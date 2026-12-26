package vn.memay.dashboard;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.mock.web.MockHttpServletRequest;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
class PublicMetricsFailureTest {
 @Test void databaseFailureStillReturns204(){
  var service=mock(MetricsService.class);
  doThrow(new DataAccessResourceFailureException("down")).when(service).recordVisit(any());
  doThrow(new DataAccessResourceFailureException("down")).when(service).recordBookView(any(),any());
  var controller=new PublicMetricsController(service, new vn.memay.common.ClientAddress(""));
  var request=new MockHttpServletRequest();
  assertThat(controller.visit(request).getStatusCode().value()).isEqualTo(204);
  assertThat(controller.bookView("MM-1",request).getStatusCode().value()).isEqualTo(204);
 }
}
