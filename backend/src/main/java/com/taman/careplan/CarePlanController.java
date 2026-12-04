package com.taman.careplan;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.taman.careplan.CarePlanService.ItemInput;

@RestController
@RequestMapping("/care-plans")
public class CarePlanController {

    private final CarePlanService carePlanService;

    public CarePlanController(CarePlanService carePlanService) {
        this.carePlanService = carePlanService;
    }

    public record CreateRequest(Long patientId, Long visitId, String title,
                               String startDate, String endDate, List<ItemInput> items) {}

    public record UpdateRequest(String title, String startDate, String endDate, 
                               List<ItemInput> items) {}

    public record CreateVersionRequest(String changeReason) {}

    public record RecordExecutionRequest(String execDate, String status, String note) {}

    public record DayLogRequest(List<Long> completedItemIds, String note) {}

    @GetMapping
    public Map<String, Object> list(@RequestParam(required = false) Long patientId,
                                   @RequestParam(required = false) String status,
                                   @RequestParam(defaultValue = "1") int page,
                                   @RequestParam(defaultValue = "20") int limit) {
        return carePlanService.list(patientId, status, page, limit);
    }

    @GetMapping("/{id}")
    public Map<String, Object> detail(@PathVariable long id) {
        return carePlanService.detail(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> create(@RequestBody CreateRequest body) {
        long patientId = com.taman.common.ApiException.required(body.patientId(), "patientId", "Vui lòng chọn bệnh nhân");
        long visitId = com.taman.common.ApiException.required(body.visitId(), "visitId", "Vui lòng chọn lần khám liên quan");
        return carePlanService.create(patientId, visitId, body.title(),
                                      body.startDate(), body.endDate(), body.items());
    }

    @PatchMapping("/{id}")
    public Map<String, Object> update(@PathVariable long id, @RequestBody UpdateRequest body) {
        return carePlanService.update(id, body.title(), body.startDate(), 
                                      body.endDate(), body.items());
    }

    @PostMapping("/{id}/publish")
    public Map<String, Object> publish(@PathVariable long id) {
        return carePlanService.publish(id);
    }

    @PostMapping("/{id}/new-version")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> createNewVersion(@PathVariable long id, 
                                               @RequestBody CreateVersionRequest body) {
        return carePlanService.createNewVersion(id, body.changeReason());
    }

    @PostMapping("/items/{itemId}/executions")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> recordExecution(@PathVariable long itemId,
                                              @RequestBody RecordExecutionRequest body) {
        return carePlanService.recordExecution(itemId, body.execDate(), 
                                              body.status(), body.note());
    }

    @GetMapping("/{id}/progress")
    public Map<String, Object> getProgress(@PathVariable long id,
                                          @RequestParam(required = false) String fromDate,
                                          @RequestParam(required = false) String toDate) {
        return carePlanService.getProgress(id, fromDate, toDate);
    }

    /** UI-04: lưu ghi nhận cả ngày trong một lần (hạng mục đã làm + ghi chú khó khăn). */
    @PutMapping("/{id}/days/{date}")
    public Map<String, Object> saveDay(@PathVariable long id, @PathVariable String date,
                                       @RequestBody DayLogRequest body) {
        return carePlanService.saveDayLog(id, date, body.completedItemIds(), body.note());
    }
}
