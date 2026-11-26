package cn.weaving.workbench.web;

import cn.weaving.workbench.service.ApiException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.Map;

@RestControllerAdvice
public class ApiExceptionHandler {
    @ExceptionHandler(ApiException.class)
    public ResponseEntity<Map<String, String>> api(ApiException exception) { return ResponseEntity.status(exception.getStatus()).body(Map.of("error", exception.getMessage())); }
    @ExceptionHandler(OptimisticLockingFailureException.class)
    public ResponseEntity<Map<String, String>> optimistic() { return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", "事项已被其他人修改，请刷新后重试")); }
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, String>> validation(MethodArgumentNotValidException exception) { return ResponseEntity.badRequest().body(Map.of("error", "请求参数无效")); }
    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, String>> other(Exception exception) { return ResponseEntity.internalServerError().body(Map.of("error", "服务器内部错误")); }
}
