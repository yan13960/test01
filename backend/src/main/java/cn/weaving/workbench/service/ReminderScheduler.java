package cn.weaving.workbench.service;

import cn.weaving.workbench.domain.OrganizationSetting;
import cn.weaving.workbench.domain.WorkItem;
import cn.weaving.workbench.repo.NotificationRepository;
import cn.weaving.workbench.repo.SettingRepository;
import cn.weaving.workbench.repo.UserRepository;
import cn.weaving.workbench.repo.WorkItemRepository;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Component
public class ReminderScheduler {
    private static final List<String> REMINDABLE = List.of("tasks", "deliveries", "quality", "plans");
    private final WorkItemRepository items;
    private final UserRepository users;
    private final NotificationRepository notifications;
    private final SettingRepository settings;
    public ReminderScheduler(WorkItemRepository items, UserRepository users, NotificationRepository notifications, SettingRepository settings) { this.items = items; this.users = users; this.notifications = notifications; this.settings = settings; }

    @Scheduled(fixedDelayString = "${workbench.reminders.scan-interval-ms:600000}")
    @Transactional
    public void dispatchDueReminders() {
        var configs = settings.findBySettingKey("reminders").stream().collect(java.util.stream.Collectors.toMap(OrganizationSetting::getOrganization, OrganizationSetting::getValue));
        for (var user : users.findAll().stream().filter(value -> value.isActive() && value.getRole().equals("admin")).toList()) {
            String organization = user.getOrganization(); Map<String, Object> config = configs.getOrDefault(organization, Map.of("enabled", true, "hoursBefore", 24));
            if (!Boolean.parseBoolean(String.valueOf(config.getOrDefault("enabled", true)))) continue;
            int hours = Math.max(1, Math.min(168, Integer.parseInt(String.valueOf(config.getOrDefault("hoursBefore", 24)))));
            Instant cutoff = Instant.now().plusSeconds(hours * 3600L);
            for (WorkItem item : items.findByKindInAndOrganization(REMINDABLE, organization)) {
                JsonNode data = item.getData(); String due = data.path("due").asText(""); if (due.isBlank() || done(item.getKind(), data)) continue;
                Instant deadline = parseDeadline(due); if (deadline == null || deadline.isAfter(cutoff)) continue;
                users.findFirstByOrganizationAndNameAndActiveTrue(organization, data.path("owner").asText()).ifPresent(owner -> {
                    String title = title(item.getKind()) + "即将到期或已逾期"; String body = data.path("title").asText() + " · 截止 " + due + " [" + item.getKind() + ":" + item.getId() + "]";
                    if (!notifications.existsByUser_IdAndTitleAndBody(owner.getId(), title, body)) notifications.save(new cn.weaving.workbench.domain.Notification(UUID.randomUUID().toString(), organization, owner, title, body, Instant.now()));
                });
            }
        }
    }
    private static boolean done(String kind, JsonNode data) { return kind.equals("tasks") && data.path("state").asText().equals("已完成") || kind.equals("quality") && data.path("status").asText().equals("已关闭") || kind.equals("deliveries") && data.path("status").asText().equals("已交付") || kind.equals("plans") && data.path("status").asText().equals("已完成"); }
    private static String title(String kind) { return switch (kind) { case "tasks" -> "任务"; case "deliveries" -> "交付"; case "quality" -> "质量问题"; default -> "计划"; }; }
    private static Instant parseDeadline(String value) {
        try { return Instant.parse(value); } catch (Exception ignored) { }
        try { return LocalDateTime.parse(value).atZone(ZoneId.systemDefault()).toInstant(); } catch (Exception ignored) { }
        try { return LocalDate.parse(value).atStartOfDay(ZoneId.systemDefault()).toInstant(); } catch (Exception ignored) { return null; }
    }
}
