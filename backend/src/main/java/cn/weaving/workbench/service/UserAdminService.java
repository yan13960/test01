package cn.weaving.workbench.service;

import cn.weaving.workbench.domain.UserAccount;
import cn.weaving.workbench.repo.UserRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class UserAdminService {
    private static final Set<String> ROLES = Set.of("admin", "manager", "member", "delivery", "quality");
    private final UserRepository users;
    private final PasswordEncoder passwords;
    private final AuditService audit;
    public UserAdminService(UserRepository users, PasswordEncoder passwords, AuditService audit) { this.users = users; this.passwords = passwords; this.audit = audit; }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> list(UserAccount actor) {
        requireAdmin(actor);
        return users.findByOrganizationOrderByName(actor.getOrganization()).stream().map(user -> Map.<String, Object>of("id", user.getId(), "username", user.getUsername(), "name", user.getName(), "role", user.getRole(), "organization", user.getOrganization(), "active", user.isActive(), "createdAt", user.getCreatedAt().toString())).toList();
    }

    @Transactional
    public Map<String, Object> create(Map<String, Object> body, UserAccount actor) {
        requireAdmin(actor); String username = AuthService.required(body, "username", "账号", 80).toLowerCase();
        if (!username.matches("[a-z0-9._-]{3,80}")) throw ApiException.badRequest("账号须为 3 至 80 位英文、数字或 ._- 符号");
        String name = AuthService.required(body, "name", "姓名", 80); String password = AuthService.required(body, "password", "初始密码", 256); String role = String.valueOf(body.getOrDefault("role", "member"));
        if (password.length() < 12) throw ApiException.badRequest("初始密码至少需要 12 个字符"); if (!ROLES.contains(role)) throw ApiException.badRequest("角色无效");
        try {
            var user = users.saveAndFlush(new UserAccount(UUID.randomUUID().toString(), username, name, passwords.encode(password), role, actor.getOrganization(), true, Instant.now()));
            audit.record(actor, "创建用户", "users", user.getId(), Map.of("username", username, "role", role, "name", name)); return AuthService.publicUser(user);
        } catch (DataIntegrityViolationException exception) { throw ApiException.conflict("账号或组织内姓名已存在"); }
    }

    @Transactional
    public Map<String, Object> update(String id, Map<String, Object> body, UserAccount actor) {
        requireAdmin(actor); var user = users.findById(id).filter(value -> value.getOrganization().equals(actor.getOrganization())).orElseThrow(() -> ApiException.notFound("未找到用户"));
        String role = String.valueOf(body.getOrDefault("role", user.getRole())); if (!ROLES.contains(role)) throw ApiException.badRequest("角色无效");
        boolean active = body.containsKey("active") ? Boolean.parseBoolean(String.valueOf(body.get("active"))) : user.isActive(); if (user.getId().equals(actor.getId()) && !active) throw ApiException.badRequest("不能停用当前登录账号");
        if (user.isActive() && user.getRole().equals("admin") && (!active || !role.equals("admin")) && users.countByOrganizationAndRoleAndActiveTrue(actor.getOrganization(), "admin") <= 1) throw ApiException.conflict("组织至少需要保留一名启用的系统管理员");
        user.setRole(role); user.setActive(active); audit.record(actor, "更新用户权限", "users", id, Map.of("role", role, "active", active)); return AuthService.publicUser(user);
    }
    private static void requireAdmin(UserAccount actor) { if (!actor.getRole().equals("admin")) throw ApiException.forbidden("只有系统管理员可以维护用户"); }
}
