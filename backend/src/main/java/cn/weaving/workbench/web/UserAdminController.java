package cn.weaving.workbench.web;

import cn.weaving.workbench.domain.UserAccount;
import cn.weaving.workbench.service.UserAdminService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/users")
public class UserAdminController {
    private final UserAdminService service;
    public UserAdminController(UserAdminService service) { this.service = service; }
    @GetMapping public List<Map<String, Object>> list(@AuthenticationPrincipal UserAccount actor) { return service.list(actor); }
    @PostMapping @ResponseStatus(HttpStatus.CREATED) public Map<String, Object> create(@RequestBody Map<String, Object> body, @AuthenticationPrincipal UserAccount actor) { return service.create(body, actor); }
    @PatchMapping("/{id}") public Map<String, Object> update(@PathVariable String id, @RequestBody Map<String, Object> body, @AuthenticationPrincipal UserAccount actor) { return service.update(id, body, actor); }
}
