package cn.weaving.workbench.web;

import cn.weaving.workbench.domain.UserAccount;
import cn.weaving.workbench.service.FileStorageService;
import cn.weaving.workbench.service.WorkbenchService;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.http.HttpStatus;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.core.io.Resource;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class WorkbenchController {
    private final WorkbenchService workbench;
    private final FileStorageService files;
    public WorkbenchController(WorkbenchService workbench, FileStorageService files) { this.workbench = workbench; this.files = files; }

    @GetMapping("/people") public List<Map<String, Object>> people(@AuthenticationPrincipal UserAccount actor) { return workbench.people(actor); }
    @GetMapping("/notifications") public List<Map<String, Object>> notifications(@AuthenticationPrincipal UserAccount actor) { return workbench.notifications(actor); }
    @PatchMapping("/notifications/{id}") public Map<String, Object> markRead(@PathVariable String id, @AuthenticationPrincipal UserAccount actor) { return workbench.markNotificationRead(id, actor); }

    @GetMapping("/settings") public Map<String, Object> settings(@AuthenticationPrincipal UserAccount actor) { return workbench.settings(actor); }
    @PutMapping("/settings/reminders") public Map<String, Object> updateReminders(@RequestBody JsonNode body, @AuthenticationPrincipal UserAccount actor) { return workbench.saveReminderSettings(body, actor); }

    @GetMapping("/audit") public List<Map<String, Object>> audit(@AuthenticationPrincipal UserAccount actor) { return workbench.auditLog(actor); }
    @PostMapping("/audit/export") public Map<String, Object> export(@RequestBody Map<String, String> body, @AuthenticationPrincipal UserAccount actor) { workbench.recordExport(actor, body.get("module")); return Map.of("ok", true); }

    @PostMapping(value = "/files", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> upload(@RequestParam("file") MultipartFile file, @AuthenticationPrincipal UserAccount actor) { return files.upload(file, actor); }
    @GetMapping("/files/{key}")
    public ResponseEntity<Resource> download(@PathVariable String key, @AuthenticationPrincipal UserAccount actor) {
        var result = files.download(key, actor);
        return ResponseEntity.ok().contentType(parseMime(result.mime())).header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(result.filename(), StandardCharsets.UTF_8).build().toString()).header("X-Content-Type-Options", "nosniff").body(result.resource());
    }

    @GetMapping("/{kind}") public List<Map<String, Object>> list(@PathVariable String kind, @AuthenticationPrincipal UserAccount actor) { return workbench.list(kind, actor); }
    @PostMapping("/{kind}") @ResponseStatus(HttpStatus.CREATED) public Map<String, Object> create(@PathVariable String kind, @RequestBody JsonNode body, @AuthenticationPrincipal UserAccount actor) { return workbench.create(kind, body, actor); }
    @GetMapping("/{kind}/{id}") public Map<String, Object> get(@PathVariable String kind, @PathVariable String id, @AuthenticationPrincipal UserAccount actor) { return workbench.get(kind, id, actor); }
    @PatchMapping("/{kind}/{id}") public Map<String, Object> update(@PathVariable String kind, @PathVariable String id, @RequestBody JsonNode body, @AuthenticationPrincipal UserAccount actor) { return workbench.update(kind, id, body, actor); }
    @PutMapping("/{kind}/{id}") public Map<String, Object> replace(@PathVariable String kind, @PathVariable String id, @RequestBody JsonNode body, @AuthenticationPrincipal UserAccount actor) { return workbench.update(kind, id, body, actor); }
    @DeleteMapping("/{kind}/{id}") public ResponseEntity<Void> delete(@PathVariable String kind, @PathVariable String id, @AuthenticationPrincipal UserAccount actor) { workbench.delete(kind, id, actor); return ResponseEntity.noContent().build(); }

    private static MediaType parseMime(String mime) { try { return MediaType.parseMediaType(mime); } catch (Exception ignored) { return MediaType.APPLICATION_OCTET_STREAM; } }
}
