package com.taman.patient;

import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/patients")
public class PatientController {

    private final PatientService patientService;

    public PatientController(PatientService patientService) {
        this.patientService = patientService;
    }

    public record SearchRequest(String keyword, Long doctorId, Long departmentId,
                               int page, int limit) {}

    public record CreateRequest(String fullName, String dateOfBirth, String gender,
                               String phone, String email, String address,
                               Long departmentId, String adminNotes) {}

    public record UpdateRequest(String fullName, String dateOfBirth, String gender,
                               String phone, String email, String address,
                               Long departmentId, String adminNotes) {}

    public record AssignDoctorRequest(Long doctorId, String reason) {}

    @GetMapping
    public Map<String, Object> search(@RequestParam(required = false) String keyword,
                                     @RequestParam(required = false) Long doctorId,
                                     @RequestParam(required = false) Long departmentId,
                                     @RequestParam(defaultValue = "1") int page,
                                     @RequestParam(defaultValue = "20") int limit) {
        return patientService.search(keyword, doctorId, departmentId, page, limit);
    }

    @GetMapping("/{id}")
    public Map<String, Object> detail(@PathVariable long id) {
        return patientService.detail(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> create(@RequestBody CreateRequest body) {
        return patientService.create(body.fullName(), body.dateOfBirth(), body.gender(),
                                     body.phone(), body.email(), body.address(),
                                     body.departmentId(), body.adminNotes());
    }

    @PatchMapping("/{id}")
    public Map<String, Object> update(@PathVariable long id, @RequestBody UpdateRequest body) {
        return patientService.update(id, body.fullName(), body.dateOfBirth(), body.gender(),
                                     body.phone(), body.email(), body.address(),
                                     body.departmentId(), body.adminNotes());
    }

    @PostMapping("/{id}/assign-doctor")
    public Map<String, Object> assignDoctor(@PathVariable long id, 
                                           @RequestBody AssignDoctorRequest body) {
        return patientService.assignDoctor(id, body.doctorId(), body.reason());
    }
}
