package cn.weaving.workbench.service;

import cn.weaving.workbench.domain.Notification;
import cn.weaving.workbench.domain.OrganizationSetting;
import cn.weaving.workbench.domain.UserAccount;
import cn.weaving.workbench.domain.WorkItem;
import cn.weaving.workbench.repo.AuditRepository;
import cn.weaving.workbench.repo.NotificationRepository;
import cn.weaving.workbench.repo.SettingRepository;
import cn.weaving.workbench.repo.UserRepository;
import cn.weaving.workbench.repo.WorkItemRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class WorkbenchService {
    public static final List<String> KINDS = List.of("tasks", "projects", "deliveries", "quality", "events", "plans", "records", "documents", "comments");
    private static final Map<String, String> LABELS = Map.of("tasks", "任务", "projects", "项目", "deliveries", "交付", "quality", "质量问题", "events", "日程", "plans", "计划", "records", "工作记录", "documents", "文档", "comments", "评论");
    private final WorkItemRepository items;
    private final UserRepository users;
    private final NotificationRepository notifications;
    private final SettingRepository settings;
    private final AuditService audit;
    private final AuditRepository auditRepository;
    private final UserAdminService userAdmin;
    private final ObjectMapper mapper;

    public WorkbenchService(WorkItemRepository items, UserRepository users, NotificationRepository notifications, SettingRepository settings, AuditService audit, AuditRepository auditRepository, UserAdminService userAdmin, ObjectMapper mapper) {
        this.items = items; this.users = users; this.notifications = notifications; this.settings = settings; this.audit = audit; this.auditRepository = auditRepository; this.userAdmin = userAdmin; this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> list(String kind, UserAccount actor) {
        checkKind(kind); return items.findByKindAndOrganizationOrderByUpdatedAtDesc(kind, actor.getOrganization()).stream().map(this::toApi).toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> get(String kind, String id, UserAccount actor) { checkKind(kind); return toApi(find(kind, id, actor)); }

    @Transactional
    public Map<String, Object> create(String kind, JsonNode input, UserAccount actor) {
        checkKind(kind); if (!canWrite(kind, actor.getRole())) throw ApiException.forbidden("当前角色没有创建权限");
        ObjectNode data = normalize(kind, input, null); validateRelations(kind, data, actor);
        String id = UUID.randomUUID().toString(); Instant time = Instant.now();
        if (kind.equals("documents")) {
            WorkItem prior = items.findByKindAndOrganizationOrderByUpdatedAtDesc(kind, actor.getOrganization()).stream().filter(row -> text(row.getData(), "title").equals(text(data, "title"))).findFirst().orElse(null);
            data.put("documentVersion", prior == null ? 1 : Math.max(1, integer(prior.getData(), "documentVersion", 1)) + 1);
            if (prior != null) data.put("previousVersionId", prior.getId()); else data.putNull("previousVersionId");
        }
        if (kind.equals("comments")) {
            WorkItem target = find(text(data, "targetKind"), text(data, "targetId"), actor); data.put("author", actor.getName());
            if (!target.getCreatedBy().getId().equals(actor.getId())) notify(target.getCreatedBy(), actor.getOrganization(), "业务事项有新评论", text(data, "content"));
        }
        WorkItem saved = items.saveAndFlush(new WorkItem(id, kind, actor.getOrganization(), data, actor, time));
        if (Set.of("tasks", "projects", "deliveries", "quality", "plans").contains(kind)) notifyOwner(actor, text(data, "owner"), LABELS.get(kind) + "分派给你", text(data, "title"));
        audit.record(actor, "创建" + LABELS.get(kind), kind, id, Map.of("title", text(data, "title")));
        return toApi(saved);
    }

    @Transactional
    public Map<String, Object> update(String kind, String id, JsonNode input, UserAccount actor) {
        checkKind(kind); if (!canWrite(kind, actor.getRole())) throw ApiException.forbidden("当前角色没有修改权限");
        WorkItem item = find(kind, id, actor); ObjectNode old = item.getData().deepCopy();
        boolean ownerRestricted = Set.of("tasks", "events", "plans", "records", "documents", "comments").contains(kind);
        if (!actor.getRole().equals("admin") && !actor.getRole().equals("manager") && ownerRestricted && !item.getCreatedBy().getId().equals(actor.getId()) && !text(old, "owner").equals(actor.getName())) throw ApiException.forbidden("只能修改自己创建或负责的事项");
        if (input.has("version") && input.path("version").asLong() != item.getVersion() + 1) throw ApiException.conflict("事项已被其他人修改，请刷新后重试");
        ObjectNode data = normalize(kind, input, old); validateRelations(kind, data, actor);
        if (kind.equals("quality") && !text(data, "status").equals(text(old, "status"))) {
            Map<String, String> next = Map.of("待处理", "整改中", "整改中", "待复验", "待复验", "已关闭");
            if (!text(data, "status").equals(next.get(text(old, "status")))) throw ApiException.conflict("质量问题状态不能从" + text(old, "status") + "变更为" + text(data, "status"));
        }
        if (kind.equals("quality") && text(data, "status").equals("已关闭") && text(data, "reinspection").isBlank()) throw ApiException.badRequest("关闭质量问题前必须填写复验记录");
        if (kind.equals("tasks") && !text(data, "state").equals(text(old, "state"))) {
            Map<String, String> next = Map.of("待开始", "进行中", "进行中", "已完成", "已完成", "待开始");
            if (!text(data, "state").equals(next.get(text(old, "state"))) && !Set.of("admin", "manager").contains(actor.getRole())) throw ApiException.conflict("任务状态变更不符合当前状态");
        }
        if (kind.equals("deliveries") && number(data, "progress", 0) < number(old, "progress", 0) && !Set.of("admin", "manager").contains(actor.getRole())) throw ApiException.conflict("交付进度不能回退，请联系管理者修正");
        item.update(data, actor, Instant.now()); WorkItem saved = items.saveAndFlush(item);
        if (Set.of("tasks", "projects", "deliveries", "quality", "plans").contains(kind) && !text(data, "owner").equals(text(old, "owner"))) notifyOwner(actor, text(data, "owner"), LABELS.get(kind) + "已分派给你", text(data, "title"));
        Map<String, Object> details = new HashMap<>(); details.put("changedFields", iterableFields(input)); details.put("beforeState", firstNonBlank(text(old, "state"), text(old, "status"), String.valueOf(old.path("progress").asText("")))); details.put("afterState", firstNonBlank(text(data, "state"), text(data, "status"), String.valueOf(data.path("progress").asText(""))));
        audit.record(actor, "更新" + LABELS.get(kind), kind, id, details); return toApi(saved);
    }

    @Transactional
    public void delete(String kind, String id, UserAccount actor) {
        checkKind(kind); WorkItem item = find(kind, id, actor);
        boolean ownerDelete = Set.of("events", "plans", "records", "documents", "comments").contains(kind) && item.getCreatedBy().getId().equals(actor.getId());
        if (!actor.getRole().equals("admin") && !ownerDelete) throw ApiException.forbidden("当前角色不能删除该事项");
        audit.record(actor, "删除" + LABELS.get(kind), kind, id, Map.of("title", text(item.getData(), "title")));
        items.delete(item);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> people(UserAccount actor) {
        return users.findByOrganizationAndActiveTrueOrderByName(actor.getOrganization()).stream().map(user -> Map.<String, Object>of("id", user.getId(), "name", user.getName(), "role", user.getRole())).toList();
    }
    @Transactional(readOnly = true) public List<Map<String, Object>> users(UserAccount actor) { return userAdmin.list(actor); }
    @Transactional public Map<String, Object> createUser(Map<String, Object> body, UserAccount actor) { return userAdmin.create(body, actor); }
    @Transactional public Map<String, Object> updateUser(String id, Map<String, Object> body, UserAccount actor) { return userAdmin.update(id, body, actor); }

    @Transactional
    public List<Map<String, Object>> notifications(UserAccount actor) {
        return notifications.findTop100ByUser_IdOrderByCreatedAtDesc(actor.getId()).stream().map(item -> Map.<String, Object>of("id", item.getId(), "title", item.getTitle(), "body", item.getBody().replaceAll(" \\[([a-z]+):[0-9a-f-]+\\]$", ""), "read", item.isRead(), "createdAt", item.getCreatedAt().toString())).toList();
    }

    @Transactional
    public Map<String, Object> markNotificationRead(String id, UserAccount actor) {
        var notification = notifications.findByIdAndUser_Id(id, actor.getId()).orElseThrow(() -> ApiException.notFound("未找到通知")); notification.markRead(); return Map.of("ok", true);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> settings(UserAccount actor) {
        requireRole(actor, "admin");
        Map<String, Object> defaultValue = new HashMap<>(Map.of("enabled", true, "hoursBefore", 24));
        return settings.findById(new OrganizationSetting.Key(actor.getOrganization(), "reminders")).map(OrganizationSetting::getValue).orElse(defaultValue);
    }

    @Transactional
    public Map<String, Object> saveReminderSettings(JsonNode input, UserAccount actor) {
        requireRole(actor, "admin"); int hours = input.path("hoursBefore").asInt(-1);
        if (!Set.of(1, 4, 12, 24, 48, 72, 168).contains(hours)) throw ApiException.badRequest("提醒提前时间无效");
        Map<String, Object> value = Map.of("enabled", input.path("enabled").asBoolean(false), "hoursBefore", hours);
        var key = new OrganizationSetting.Key(actor.getOrganization(), "reminders");
        var setting = settings.findById(key).orElseGet(() -> new OrganizationSetting(actor.getOrganization(), "reminders", value, Instant.now())); setting.update(value, Instant.now()); settings.save(setting);
        audit.record(actor, "更新提醒规则", "settings", null, value); return value;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> auditLog(UserAccount actor) {
        requireRole(actor, "admin");
        return auditRows(actor);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> auditRows(UserAccount actor) {
        // Kept behind the caller's organization check; repository list is bounded to the latest 500 rows.
        return auditRepositoryRows(actor);
    }

    private List<Map<String, Object>> auditRepositoryRows(UserAccount actor) {
        return auditRepository.findTop500ByOrganizationOrderByCreatedAtDesc(actor.getOrganization()).stream().map(row -> {
            Map<String, Object> value = new HashMap<>(); value.put("id", row.getId()); value.put("actor", row.getActorName()); value.put("action", row.getAction()); value.put("kind", row.getEntityKind()); value.put("entityId", row.getEntityId()); value.put("detail", row.getDetail()); value.put("createdAt", row.getCreatedAt().toString()); return value;
        }).toList();
    }

    @Transactional
    public void recordExport(UserAccount actor, String kind) {
        checkKind(kind); audit.record(actor, "导出列表", kind, null, Map.of("count", items.countByKindAndOrganization(kind, actor.getOrganization())));
    }

    private void validateRelations(String kind, ObjectNode data, UserAccount actor) {
        if (Set.of("tasks", "projects", "deliveries", "quality", "plans").contains(kind)) {
            String owner = required(data, "owner", "负责人", 80);
            if (users.findFirstByOrganizationAndNameAndActiveTrue(actor.getOrganization(), owner).isEmpty()) throw ApiException.badRequest("负责人“" + owner + "”尚未开通工作台账号，请先创建用户");
        }
        if (Set.of("tasks", "quality").contains(kind) && !text(data, "project").isBlank()) {
            boolean found = items.findByKindAndOrganizationOrderByUpdatedAtDesc("projects", actor.getOrganization()).stream().anyMatch(project -> text(project.getData(), "title").equals(text(data, "project")));
            if (!found) throw ApiException.badRequest("关联项目不存在");
        }
        if (kind.equals("documents") && !text(data, "relatedId").isBlank()) {
            String relatedKind = required(data, "relatedKind", "关联业务模块", 30); find(relatedKind, text(data, "relatedId"), actor);
        }
    }

    private ObjectNode normalize(String kind, JsonNode input, JsonNode previous) {
        ObjectNode value = mapper.createObjectNode();
        if (previous != null && previous.isObject()) value.setAll((ObjectNode) previous);
        if (input != null && input.isObject()) input.fields().forEachRemaining(field -> { if (!Set.of("id", "organization", "createdBy", "createdAt", "updatedAt", "version").contains(field.getKey())) value.set(field.getKey(), field.getValue()); });
        switch (kind) {
            case "tasks" -> { require(value, "title", "任务名称", 200); require(value, "owner", "负责人", 80); value.put("project", limited(value, "project", 200)); value.put("due", limited(value, "due", 80)); if (!Set.of("高", "中", "低").contains(text(value, "priority"))) value.put("priority", "中"); if (text(value, "state").isBlank()) value.put("state", "待开始"); if (!Set.of("待开始", "进行中", "已完成").contains(text(value, "state"))) throw ApiException.badRequest("无效的任务状态"); }
            case "projects" -> { require(value, "title", "项目名称", 200); require(value, "owner", "负责人", 80); value.put("code", limited(value, "code", 60)); value.put("stage", fallback(limited(value, "stage", 80), "立项")); value.put("progress", clamp(number(value, "progress", 0))); value.put("due", limited(value, "due", 80)); value.put("status", fallback(limited(value, "status", 40), "进行中")); }
            case "deliveries" -> { require(value, "title", "交付事项", 200); require(value, "owner", "负责人", 80); value.put("code", limited(value, "code", 60)); value.put("order", limited(value, "order", 100)); value.put("progress", clamp(number(value, "progress", 0))); value.put("due", limited(value, "due", 80)); value.put("status", number(value, "progress", 0) >= 100 ? "已交付" : fallback(limited(value, "status", 40), number(value, "progress", 0) >= 90 ? "关注风险" : "正常推进")); value.put("evidence", limited(value, "evidence", 1000)); }
            case "quality" -> { require(value, "title", "质量问题", 200); require(value, "owner", "责任人", 80); value.put("code", limited(value, "code", 60)); value.put("project", limited(value, "project", 200)); value.put("due", limited(value, "due", 80)); if (previous == null) value.put("status", "待处理"); else value.put("status", fallback(text(value, "status"), text(previous, "status"))); if (!Set.of("待处理", "整改中", "待复验", "已关闭").contains(text(value, "status"))) throw ApiException.badRequest("无效的质量问题状态"); value.put("rootCause", limited(value, "rootCause", 2000)); value.put("correction", limited(value, "correction", 2000)); value.put("reinspection", limited(value, "reinspection", 2000)); }
            case "events" -> { require(value, "title", "日程标题", 200); require(value, "start", "开始时间", 80); value.put("end", limited(value, "end", 80)); value.put("project", limited(value, "project", 200)); value.put("location", limited(value, "location", 200)); value.put("attendees", limited(value, "attendees", 500)); }
            case "plans" -> { require(value, "title", "计划目标", 200); require(value, "owner", "负责人", 80); value.put("period", limited(value, "period", 80)); value.put("due", limited(value, "due", 80)); value.put("progress", clamp(number(value, "progress", 0))); value.put("status", fallback(limited(value, "status", 40), "待开始")); value.put("description", limited(value, "description", 2000)); }
            case "records" -> { require(value, "title", "记录标题", 200); require(value, "content", "记录内容", 5000); value.put("related", limited(value, "related", 200)); }
            case "documents" -> { require(value, "title", "资料名称", 200); value.put("project", limited(value, "project", 200)); require(value, "storageKey", "附件", 200); value.put("filename", limited(value, "filename", 255)); value.put("mime", fallback(limited(value, "mime", 120), "application/octet-stream")); value.put("size", number(value, "size", 0)); }
            case "comments" -> { require(value, "targetKind", "关联事项类型", 30); if (!KINDS.contains(text(value, "targetKind"))) throw ApiException.badRequest("关联事项类型无效"); require(value, "targetId", "关联事项", 80); require(value, "content", "评论内容", 3000); }
            default -> throw ApiException.notFound("未知业务模块");
        }
        return value;
    }

    private void notifyOwner(UserAccount actor, String ownerName, String title, String body) {
        users.findFirstByOrganizationAndNameAndActiveTrue(actor.getOrganization(), ownerName).ifPresent(user -> notifications.save(new Notification(UUID.randomUUID().toString(), actor.getOrganization(), user, title, body, Instant.now())));
    }
    private void notify(UserAccount user, String organization, String title, String body) { notifications.save(new Notification(UUID.randomUUID().toString(), organization, user, title, body, Instant.now())); }
    private WorkItem find(String kind, String id, UserAccount actor) { checkKind(kind); return items.findByIdAndKindAndOrganization(id, kind, actor.getOrganization()).orElseThrow(() -> ApiException.notFound("未找到该业务事项")); }
    private void checkKind(String kind) { if (!KINDS.contains(kind)) throw ApiException.notFound("未知业务模块"); }
    private boolean canWrite(String kind, String role) { return switch (kind) { case "projects" -> Set.of("admin", "manager").contains(role); case "deliveries" -> Set.of("admin", "manager", "delivery").contains(role); case "quality" -> Set.of("admin", "manager", "quality").contains(role); default -> KINDS.contains(kind) && Set.of("admin", "manager", "member", "delivery", "quality").contains(role); }; }
    private void requireRole(UserAccount actor, String role) { if (!actor.getRole().equals(role)) throw ApiException.forbidden("只有系统管理员可以执行此操作"); }
    private Map<String, Object> toApi(WorkItem item) {
        Map<String, Object> result = mapper.convertValue(item.getData(), mapper.getTypeFactory().constructMapType(Map.class, String.class, Object.class));
        result.put("id", item.getId()); result.put("organization", item.getOrganization()); result.put("createdBy", item.getCreatedBy().getId()); result.put("version", item.getVersion() + 1); result.put("createdAt", item.getCreatedAt().toString()); result.put("updatedAt", item.getUpdatedAt().toString()); return result;
    }
    private static void require(ObjectNode data, String key, String label, int max) { String value = text(data, key).trim(); if (value.isBlank()) throw ApiException.badRequest(label + "不能为空"); if (value.length() > max) throw ApiException.badRequest(label + "不能超过" + max + "个字符"); data.put(key, value); }
    private static String required(ObjectNode data, String key, String label, int max) { String value = text(data, key).trim(); if (value.isBlank() || value.length() > max) throw ApiException.badRequest(label + "无效"); return value; }
    private static String limited(ObjectNode data, String key, int max) { String value = text(data, key); return value.length() > max ? value.substring(0, max) : value; }
    private static String text(JsonNode data, String key) { return data == null || data.path(key).isMissingNode() || data.path(key).isNull() ? "" : data.path(key).asText(""); }
    private static String fallback(String value, String fallback) { return value == null || value.isBlank() ? fallback : value; }
    private static int number(JsonNode data, String key, int fallback) { return data == null || !data.has(key) ? fallback : data.path(key).asInt(fallback); }
    private static int integer(JsonNode data, String key, int fallback) { return number(data, key, fallback); }
    private static int clamp(int value) { return Math.max(0, Math.min(100, value)); }
    private static String firstNonBlank(String first, String second, String third) { if (!first.isBlank()) return first; if (!second.isBlank()) return second; return third; }
    private static List<String> iterableFields(JsonNode input) { List<String> fields = new ArrayList<>(); input.fieldNames().forEachRemaining(name -> { if (!name.equals("version")) fields.add(name); }); return fields; }
}
