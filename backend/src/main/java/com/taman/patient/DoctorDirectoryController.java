package com.taman.patient;

import java.util.List;
import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Danh sách bác sĩ cho nhân viên y tế (không cần quyền quản trị như /users). */
@RestController
public class DoctorDirectoryController {

    private final PatientService patientService;

    public DoctorDirectoryController(PatientService patientService) {
        this.patientService = patientService;
    }

    @GetMapping("/doctors")
    public List<Map<String, Object>> doctors(@RequestParam(required = false) Long departmentId) {
        return patientService.doctors(departmentId);
    }
}
