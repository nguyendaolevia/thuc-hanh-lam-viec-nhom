package com.taman.support;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Hợp đồng: docs/api.md mục "Yêu cầu hỗ trợ". */
@RestController
@RequestMapping("/support-requests")
public class SupportController {

    public record CreateRequest(String type, String content, Long appointmentId) {}

    public record ContentRequest(String content) {}

    public record TransferRequest(Long toUserId, String reason) {}

    private final SupportService support;

    public SupportController(SupportService support) {
        this.support = support;
    }

    @GetMapping
    public Map<String, Object> list(@RequestParam(required = false) String type,
                                    @RequestParam(required = false) String status,
                                    @RequestParam(required = false) Long assigneeId,
                                    @RequestParam(defaultValue = "1") int page,
                                    @RequestParam(defaultValue = "10") int limit) {
        return support.list(type, status, assigneeId, page, limit);
    }

    @GetMapping("/assignees")
    public List<Map<String, Object>> assignees() {
        return support.assignees();
    }

    @GetMapping("/{id}")
    public Map<String, Object> detail(@PathVariable long id) {
        return support.detail(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> create(@RequestBody CreateRequest body) {
        return support.create(body.type(), body.content(), body.appointmentId());
    }

    @PostMapping("/{id}/supplements")
    public Map<String, Object> supplement(@PathVariable long id, @RequestBody ContentRequest body) {
        return support.addSupplement(id, body.content());
    }

    @PostMapping("/{id}/claim")
    public Map<String, Object> claim(@PathVariable long id) {
        return support.claim(id);
    }

    @PostMapping("/{id}/transfer")
    public Map<String, Object> transfer(@PathVariable long id, @RequestBody TransferRequest body) {
        return support.transfer(id, body.toUserId(), body.reason());
    }

    @PostMapping("/{id}/replies")
    public Map<String, Object> reply(@PathVariable long id, @RequestBody ContentRequest body) {
        return support.reply(id, body.content());
    }

    @PostMapping("/{id}/info-requests")
    public Map<String, Object> requestInfo(@PathVariable long id, @RequestBody ContentRequest body) {
        return support.requestInfo(id, body.content());
    }

    @PostMapping("/{id}/complete")
    public Map<String, Object> complete(@PathVariable long id) {
        return support.complete(id);
    }
}
