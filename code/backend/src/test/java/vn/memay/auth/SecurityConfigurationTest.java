package vn.memay.auth;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;

import static org.assertj.core.api.Assertions.assertThat;

class SecurityConfigurationTest {
    @Test
    void passwordEncoderDefaultsToBcryptStrengthTwelve() throws NoSuchMethodException {
        var method = SecurityConfiguration.class.getDeclaredMethod("passwordEncoder", int.class);
        var value = method.getParameters()[0].getAnnotation(Value.class);
        assertThat(value).isNotNull();
        assertThat(value.value()).isEqualTo("${memay.security.bcrypt-strength:12}");
        assertThat(new SecurityConfiguration().passwordEncoder(12).encode("sample-secret")).startsWith("$2a$12$");
    }

    @Test
    void adminSessionIdlesOutAfterSixtyMinutes() {
        var yaml = new org.springframework.beans.factory.config.YamlPropertiesFactoryBean();
        yaml.setResources(new org.springframework.core.io.ClassPathResource("application.yml"));
        assertThat(yaml.getObject().getProperty("server.servlet.session.timeout")).isEqualTo("60m");
    }
}
