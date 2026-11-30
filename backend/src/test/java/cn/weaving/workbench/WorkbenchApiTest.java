package cn.weaving.workbench;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.mock.web.MockMultipartFile;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;

@SpringBootTest(properties = {
    "workbench.reminders.scan-interval-ms=3600000",
    "spring.datasource.url=jdbc:h2:mem:workbench;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
    "spring.datasource.username=sa",
    "spring.datasource.password=",
    "spring.datasource.driver-class-name=org.h2.Driver"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class WorkbenchApiTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;

    @Test
    void publicShellAndGlassStylesLoadBeforeLogin() throws Exception {
        mvc.perform(get("/index.html")).andExpect(status().isOk()).andExpect(content().string(org.hamcrest.Matchers.containsString("glass.css")));
        mvc.perform(get("/navigation.js")).andExpect(status().isOk()).andExpect(content().string(org.hamcrest.Matchers.containsString("initializeHistory")));
        mvc.perform(get("/glass.css")).andExpect(status().isOk()).andExpect(content().string(org.hamcrest.Matchers.containsString(".module-dock")));
    }

    @Test
    void setupLoginRoleScopeAndQualityWorkflow() throws Exception {
        mvc.perform(get("/api/v1/setup")).andExpect(status().isOk()).andExpect(jsonPath("$.required").value(true));
        mvc.perform(post("/api/v1/setup").contentType(MediaType.APPLICATION_JSON).content("""
            {"username":"admin","name":"管理员","organization":"工厂A","password":"ProductionPass123!"}
            """)).andExpect(status().isCreated());
        MvcResult login = mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content("""
            {"username":"admin","password":"ProductionPass123!"}
            """)).andExpect(status().isOk()).andReturn();
        String cookie = login.getResponse().getCookie("wb_session").getValue();
        mvc.perform(get("/api/v1/auth/me").cookie(login.getResponse().getCookie("wb_session"))).andExpect(status().isOk()).andExpect(jsonPath("$.user.role").value("admin"));
        String adminId = mapper.readTree(login.getResponse().getContentAsString()).path("user").path("id").asText();
        mvc.perform(patch("/api/v1/users/{id}", adminId).cookie(login.getResponse().getCookie("wb_session")).contentType(MediaType.APPLICATION_JSON).content("""
            {"role":"manager"}
            """)).andExpect(status().isConflict());

        mvc.perform(post("/api/v1/users").cookie(login.getResponse().getCookie("wb_session")).contentType(MediaType.APPLICATION_JSON).content("""
            {"username":"qc-user","name":"质量员","role":"quality","password":"QualityPass123!"}
            """)).andExpect(status().isCreated());
        MvcResult qualityLogin = mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content("""
            {"username":"qc-user","password":"QualityPass123!"}
            """)).andExpect(status().isOk()).andReturn();

        mvc.perform(post("/api/v1/projects").cookie(qualityLogin.getResponse().getCookie("wb_session")).contentType(MediaType.APPLICATION_JSON).content("""
            {"title":"禁止项目","owner":"质量员"}
            """)).andExpect(status().isForbidden());

        MvcResult issue = mvc.perform(post("/api/v1/quality").cookie(qualityLogin.getResponse().getCookie("wb_session")).contentType(MediaType.APPLICATION_JSON).content("""
            {"title":"传感器尺寸偏差","owner":"质量员","status":"已关闭"}
            """)).andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("待处理")).andReturn();
        JsonNode issueJson = mapper.readTree(issue.getResponse().getContentAsString()); String id = issueJson.path("id").asText();
        mvc.perform(patch("/api/v1/quality/{id}", id).cookie(qualityLogin.getResponse().getCookie("wb_session")).contentType(MediaType.APPLICATION_JSON).content("""
            {"status":"待复验","version":1}
            """)).andExpect(status().isConflict());
        MvcResult repaired = mvc.perform(patch("/api/v1/quality/{id}", id).cookie(qualityLogin.getResponse().getCookie("wb_session")).contentType(MediaType.APPLICATION_JSON).content("""
            {"status":"整改中","correction":"返工并复测","version":1}
            """)).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("整改中")).andReturn();
        assertThat(mapper.readTree(repaired.getResponse().getContentAsString()).path("version").asLong()).isEqualTo(2);

        MockMultipartFile upload = new MockMultipartFile("file", "验收记录.txt", "text/plain", "验收内容".getBytes(java.nio.charset.StandardCharsets.UTF_8));
        MvcResult uploaded = mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart("/api/v1/files").file(upload).cookie(login.getResponse().getCookie("wb_session"))).andExpect(status().isCreated()).andReturn();
        JsonNode file = mapper.readTree(uploaded.getResponse().getContentAsString());
        String documentBody = mapper.writeValueAsString(Map.of("title", "验收资料", "project", "", "filename", file.path("filename").asText(), "storageKey", file.path("storageKey").asText(), "mime", file.path("mime").asText(), "size", file.path("size").asInt()));
        MvcResult document = mvc.perform(post("/api/v1/documents").cookie(login.getResponse().getCookie("wb_session")).contentType(MediaType.APPLICATION_JSON).content(documentBody)).andExpect(status().isCreated()).andExpect(jsonPath("$.documentVersion").value(1)).andReturn();
        MvcResult download = mvc.perform(get("/api/v1/files/{key}", file.path("storageKey").asText()).cookie(login.getResponse().getCookie("wb_session"))).andExpect(status().isOk()).andReturn();
        assertThat(download.getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8)).isEqualTo("验收内容");
        assertThat(mapper.readTree(document.getResponse().getContentAsString()).path("previousVersionId").isNull()).isTrue();
    }
}
