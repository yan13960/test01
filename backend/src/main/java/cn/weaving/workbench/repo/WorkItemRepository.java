package cn.weaving.workbench.repo;

import cn.weaving.workbench.domain.WorkItem;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface WorkItemRepository extends JpaRepository<WorkItem, String> {
    List<WorkItem> findByKindAndOrganizationOrderByUpdatedAtDesc(String kind, String organization);
    Optional<WorkItem> findByIdAndKindAndOrganization(String id, String kind, String organization);
    long countByKindAndOrganization(String kind, String organization);
    List<WorkItem> findByKindIn(List<String> kinds);
    List<WorkItem> findByKindInAndOrganization(List<String> kinds, String organization);
}
