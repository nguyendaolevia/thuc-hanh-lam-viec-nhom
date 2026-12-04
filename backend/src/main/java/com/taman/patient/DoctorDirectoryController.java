package com.taman.patient;

import java.util.List;
import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Danh mục bác sĩ và khoa dùng cho các ô chọn (không cần quyền quản trị như /users). */
@RestController
public class DoctorDirectoryController {

    private final PatientService patientService;

    public DoctorDirectoryController(PatientService patientService) {
        this.patientService = patientService;
    }

    /** Danh mục khoa cho ô chọn khoa (UI-12 cấp tài khoản nhân viên, bác sĩ). */
    @GetMapping("/departments")
    public List<Map<String, Object>> departments() {
        return patientService.departments();
    }

    @GetMapping("/doctors")
    public List<Map<String, Object>> doctors(@RequestParam(required = false) Long departmentId) {
        return patientService.doctors(departmentId);
    }
}
