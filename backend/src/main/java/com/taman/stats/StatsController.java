package com.taman.stats;

import java.util.List;
import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/stats")
public class StatsController {

    private final StatsService statsService;

    public StatsController(StatsService statsService) {
        this.statsService = statsService;
    }

    @GetMapping("/operations")
    public Map<String, Object> operations(@RequestParam(required = false) String fromDate,
                                          @RequestParam(required = false) String toDate,
                                          @RequestParam(required = false) String status) {
        return statsService.operations(fromDate, toDate, status);
    }

    @GetMapping("/overview")
    public Map<String, Object> overview() {
        return statsService.overview();
    }

    @GetMapping("/appointments-by-date")
    public List<Map<String, Object>> appointmentsByDate(@RequestParam String fromDate,
                                                        @RequestParam String toDate) {
        return statsService.appointmentsByDate(fromDate, toDate);
    }

    @GetMapping("/support-requests")
    public Map<String, Object> supportRequestStats(@RequestParam String fromDate,
                                                   @RequestParam String toDate) {
        return statsService.supportRequestStats(fromDate, toDate);
    }

    @GetMapping("/top-doctors")
    public List<Map<String, Object>> topDoctors(@RequestParam String fromDate,
                                               @RequestParam String toDate,
                                               @RequestParam(defaultValue = "10") int limit) {
        return statsService.topDoctors(fromDate, toDate, limit);
    }

    @GetMapping("/care-plan-completion")
    public Map<String, Object> carePlanCompletion(@RequestParam String fromDate,
                                                  @RequestParam String toDate) {
        return statsService.carePlanCompletion(fromDate, toDate);
    }
}
