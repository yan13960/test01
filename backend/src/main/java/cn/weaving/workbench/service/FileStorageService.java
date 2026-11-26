package cn.weaving.workbench.service;

import cn.weaving.workbench.domain.UserAccount;
import cn.weaving.workbench.domain.WorkItem;
import cn.weaving.workbench.repo.WorkItemRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.net.InetSocketAddress;

@Service
public class FileStorageService {
    private static final Set<String> EXTENSIONS = Set.of(".pdf", ".doc", ".docx", ".xls", ".xlsx", ".csv", ".txt", ".png", ".jpg", ".jpeg", ".webp");
    private final WorkItemRepository items;
    private final AuditService audit;
    @Value("${workbench.files.directory:./data/uploads}") private String directory;
    @Value("${workbench.files.clamav-host:}") private String clamavHost;
    @Value("${workbench.files.clamav-port:3310}") private int clamavPort;
    @Value("${workbench.files.scan-required:true}") private boolean scanRequired;
    public FileStorageService(WorkItemRepository items, AuditService audit) { this.items = items; this.audit = audit; }

    public Map<String, Object> upload(MultipartFile file, UserAccount actor) {
        if (file == null || file.isEmpty()) throw ApiException.badRequest("请选择非空文件");
        if (file.getSize() > 20L * 1024 * 1024) throw new ApiException(org.springframework.http.HttpStatus.PAYLOAD_TOO_LARGE, "文件最大为 20 MB");
        String originalFilename = file.getOriginalFilename();
        String filename = originalFilename == null ? "file" : Path.of(originalFilename.replace('\\', '/')).getFileName().toString();
        String extension = extension(filename); if (!EXTENSIONS.contains(extension)) throw new ApiException(org.springframework.http.HttpStatus.UNSUPPORTED_MEDIA_TYPE, "暂不支持该文件类型");
        try {
            byte[] contents = file.getBytes(); scan(contents);
            String key = UUID.randomUUID() + extension; Path root = Path.of(directory).toAbsolutePath().normalize(); Files.createDirectories(root); Files.write(root.resolve(key), contents);
            audit.record(actor, "上传附件", "documents", key, Map.of("filename", filename, "size", contents.length, "mime", valueOr(file.getContentType(), "application/octet-stream")));
            return Map.of("storageKey", key, "filename", filename, "mime", valueOr(file.getContentType(), "application/octet-stream"), "size", contents.length);
        } catch (IOException exception) { throw new ApiException(org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE, "附件保存失败"); }
    }

    @Transactional
    public Download download(String key, UserAccount actor) {
        if (key.contains("/") || key.contains("\\") || key.contains("..")) throw ApiException.notFound("未找到附件");
        WorkItem document = items.findByKindAndOrganizationOrderByUpdatedAtDesc("documents", actor.getOrganization()).stream().filter(item -> key.equals(item.getData().path("storageKey").asText())).findFirst().orElseThrow(() -> ApiException.notFound("未找到附件"));
        Path root = Path.of(directory).toAbsolutePath().normalize(); Path file = root.resolve(key).normalize(); if (!file.startsWith(root) || !Files.isRegularFile(file)) throw ApiException.notFound("未找到附件");
        audit.record(actor, "下载附件", "documents", document.getId(), Map.of("filename", document.getData().path("filename").asText("download")));
        return new Download(new FileSystemResource(file), document.getData().path("mime").asText("application/octet-stream"), document.getData().path("filename").asText("download"));
    }

    private void scan(byte[] contents) {
        if (clamavHost == null || clamavHost.isBlank()) { if (scanRequired) throw new ApiException(org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE, "病毒扫描服务未配置，附件上传已暂停"); return; }
        try (Socket socket = new Socket()) {
            socket.connect(new InetSocketAddress(clamavHost, clamavPort), 5_000);
            socket.setSoTimeout(30_000); var output = new DataOutputStream(socket.getOutputStream()); output.write("zINSTREAM\0".getBytes(StandardCharsets.US_ASCII));
            for (int offset = 0; offset < contents.length; offset += 1024 * 1024) { int size = Math.min(1024 * 1024, contents.length - offset); output.writeInt(size); output.write(contents, offset, size); }
            output.writeInt(0); output.flush(); ByteArrayOutputStream result = new ByteArrayOutputStream();
            int value;
            while ((value = socket.getInputStream().read()) != -1 && value != 0 && result.size() < 4096) result.write(value);
            String response = result.toString(StandardCharsets.UTF_8);
            if (response.contains("FOUND")) throw new ApiException(org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY, "附件未通过安全扫描"); if (!response.contains("OK")) throw new IOException("ClamAV did not return OK");
        } catch (ApiException exception) { throw exception; }
        catch (IOException exception) { throw new ApiException(org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE, "病毒扫描服务暂不可用，附件上传已暂停"); }
    }
    private static String extension(String filename) { int dot = filename.lastIndexOf('.'); return dot < 0 ? "" : filename.substring(dot).toLowerCase(); }
    private static String valueOr(String value, String fallback) { return value == null || value.isBlank() ? fallback : value; }
    public record Download(Resource resource, String mime, String filename) { }
}
