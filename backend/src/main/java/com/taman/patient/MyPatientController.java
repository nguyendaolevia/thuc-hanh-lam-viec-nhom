package com.taman.patient;

import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** UI-03 Hồ sơ của tôi: bệnh nhân xem hồ sơ và tự sửa liên hệ. */
@RestController
@RequestMapping("/me/patient")
public class MyPatientController {

    public record ContactRequest(String phone, String address) {}

    private final PatientService patientService;

    public MyPatientController(PatientService patientService) {
        this.patientService = patientService;
    }

    @GetMapping
    public Map<String, Object> profile() {
        return patientService.myProfile();
    }

    @PatchMapping("/contact")
    public Map<String, Object> updateContact(@RequestBody ContactRequest body) {
        return patientService.updateMyContact(body.phone(), body.address());
    }
}
