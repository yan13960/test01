package cn.weaving.workbench.repo;

import cn.weaving.workbench.domain.Notification;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface NotificationRepository extends JpaRepository<Notification, String> {
    List<Notification> findTop100ByUser_IdOrderByCreatedAtDesc(String userId);
    Optional<Notification> findByIdAndUser_Id(String id, String userId);
    boolean existsByUser_IdAndTitleAndBody(String userId, String title, String body);
}
