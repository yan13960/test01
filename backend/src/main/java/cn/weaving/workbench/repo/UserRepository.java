package cn.weaving.workbench.repo;

import cn.weaving.workbench.domain.UserAccount;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<UserAccount, String> {
    Optional<UserAccount> findByUsernameIgnoreCase(String username);
    long countByOrganization(String organization);
    List<UserAccount> findByOrganizationOrderByName(String organization);
    List<UserAccount> findByOrganizationAndActiveTrueOrderByName(String organization);
    Optional<UserAccount> findFirstByOrganizationAndNameAndActiveTrue(String organization, String name);
    long countByOrganizationAndRoleAndActiveTrue(String organization, String role);
}
