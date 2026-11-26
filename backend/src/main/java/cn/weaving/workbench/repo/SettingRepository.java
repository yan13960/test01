package cn.weaving.workbench.repo;

import cn.weaving.workbench.domain.OrganizationSetting;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface SettingRepository extends JpaRepository<OrganizationSetting, OrganizationSetting.Key> {
    List<OrganizationSetting> findBySettingKey(String settingKey);
}
