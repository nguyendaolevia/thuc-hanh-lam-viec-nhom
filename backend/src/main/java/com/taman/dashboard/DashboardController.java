package com.taman.dashboard;

import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/dashboard")
public class DashboardController {

    private final DashboardService dashboardService;

    public DashboardController(DashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    @GetMapping("/patient")
    public Map<String, Object> patientDashboard() {
        return dashboardService.patientDashboard();
    }

    @GetMapping("/staff")
    public Map<String, Object> staffDashboard() {
        return dashboardService.staffDashboard();
    }
}
