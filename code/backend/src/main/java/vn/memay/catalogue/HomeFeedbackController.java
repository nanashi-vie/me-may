package vn.memay.catalogue;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.memay.common.AdminActorResolver;

@RestController
@RequestMapping("/api/v1/admin/home-feedback")
public class HomeFeedbackController {
    private final HomeFeedbackService feedback;
    private final AdminActorResolver actors;

    public HomeFeedbackController(HomeFeedbackService feedback, AdminActorResolver actors) {
        this.feedback = feedback;
        this.actors = actors;
    }

    @GetMapping
    public HomeFeedbackService.Config get(Authentication authentication) {
        return feedback.get(actors.current(authentication));
    }

    @PutMapping
    public HomeFeedbackService.Config save(Authentication authentication, @RequestBody HomeFeedbackService.Update request) {
        return feedback.save(actors.current(authentication), request);
    }
}
