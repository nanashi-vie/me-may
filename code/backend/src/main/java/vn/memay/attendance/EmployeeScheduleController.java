package vn.memay.attendance;

import jakarta.validation.Valid;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import vn.memay.common.AdminActorResolver;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin/attendance")
class EmployeeScheduleController {
    private final EmployeeService employees;
    private final ScheduleService schedules;
    private final MonthNoteService monthNotes;
    private final AdminActorResolver actors;

    EmployeeScheduleController(EmployeeService employees, ScheduleService schedules, MonthNoteService monthNotes, AdminActorResolver actors) {
        this.employees = employees;
        this.schedules = schedules;
        this.monthNotes = monthNotes;
        this.actors = actors;
    }

    @GetMapping("/employees")
    List<EmployeeService.Employee> employees() {
        return employees.list().stream().filter(employee -> !employee.deleted()).toList();
    }

    @PostMapping("/employees")
    @ResponseStatus(HttpStatus.CREATED)
    EmployeeService.Employee create(@Valid @RequestBody EmployeeService.Create input) {
        return employees.create(input);
    }

    @PutMapping("/employees/{id}")
    EmployeeService.Employee edit(@PathVariable long id, @Valid @RequestBody EmployeeService.Edit input,
            Authentication authentication) {
        return employees.edit(id, input, actors.current(authentication));
    }

    @DeleteMapping("/employees/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable long id, @Valid @RequestBody EmployeeService.Delete input, Authentication authentication) {
        employees.delete(id, input, actors.current(authentication));
    }

    @PutMapping("/employees/{id}/pin")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void reset(@PathVariable long id, @Valid @RequestBody EmployeeService.Pin input, Authentication authentication) {
        employees.reset(id, input, actors.current(authentication));
    }

    @GetMapping("/weeks/{monday}")
    ScheduleService.Week week(@PathVariable LocalDate monday) {
        return schedules.get(monday);
    }

    @PutMapping("/weeks/{monday}")
    ScheduleService.Week saveWeek(@PathVariable LocalDate monday, @Valid @RequestBody ScheduleService.Save input) {
        return schedules.save(monday, input);
    }

    @GetMapping("/month-notes/{month}")
    MonthNoteService.Note monthNote(@PathVariable YearMonth month) {
        return monthNotes.get(month);
    }

    @PutMapping("/month-notes/{month}")
    MonthNoteService.Note saveMonthNote(@PathVariable YearMonth month, @Valid @RequestBody MonthNoteService.Save input,
            Authentication authentication) {
        return monthNotes.save(month, input, actors.current(authentication).getEmail());
    }
}
