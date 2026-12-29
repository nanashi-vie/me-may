package vn.memay.auth;

import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import tools.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.util.Locale;
import java.util.Map;

@Configuration
public class SecurityConfiguration {
        @Bean
        PasswordEncoder passwordEncoder(@Value("${memay.security.bcrypt-strength:12}") int strength) {
                return new BCryptPasswordEncoder(strength);
        }

        @Bean
        UserDetailsService userDetailsService(AdminUserRepository repository) {
                return email -> repository.findByEmail(email.trim().toLowerCase(Locale.ROOT))
                                .map(user -> User.withUsername(user.getEmail()).password(user.getPasswordHash())
                                                .roles(user.getRole().name()).disabled(!user.isActive()).build())
                                .orElseThrow(() -> new UsernameNotFoundException("Invalid credentials"));
        }

        @Bean
        @org.springframework.core.annotation.Order(1)
        SecurityFilterChain imageWorkerSecurity(HttpSecurity http, ObjectMapper mapper,
                        org.springframework.core.env.Environment env) throws Exception {
                String token = env.getProperty("memay.media.local.worker-token", "");
                return http.securityMatcher("/actuator/imagejobs")
                                .csrf(csrf -> csrf.disable())
                                .sessionManagement(s -> s.sessionCreationPolicy(
                                        org.springframework.security.config.http.SessionCreationPolicy.STATELESS))
                                .authorizeHttpRequests(a -> a.anyRequest().permitAll())
                                .addFilterBefore(new org.springframework.web.filter.OncePerRequestFilter() {
                                        @Override
                                        protected void doFilterInternal(jakarta.servlet.http.HttpServletRequest req,
                                                HttpServletResponse res, jakarta.servlet.FilterChain chain)
                                                throws IOException, jakarta.servlet.ServletException {
                                                int managementPort = env.getProperty("local.management.port", Integer.class, -1);
                                                int appPort = env.getProperty("local.server.port", Integer.class, -1);
                                                if (!env.getProperty("memay.media.local.enabled", Boolean.class, false)
                                                        || managementPort == appPort || req.getLocalPort() != managementPort) {
                                                        json(res, mapper, 404, Map.of("error", "not_found"));
                                                        return;
                                                }
                                                String authorization = req.getHeader("Authorization");
                                                if (token.isBlank() || authorization == null || !java.security.MessageDigest.isEqual(
                                                        ("Bearer " + token).getBytes(java.nio.charset.StandardCharsets.UTF_8),
                                                        authorization.getBytes(java.nio.charset.StandardCharsets.UTF_8))) {
                                                        json(res, mapper, 401, Map.of("error", "unauthorized"));
                                                        return;
                                                }
                                                res.setHeader("Cache-Control", "no-store");
                                                chain.doFilter(req, res);
                                        }
                                }, org.springframework.security.web.access.intercept.AuthorizationFilter.class)
                                .build();
        }

        @Bean
        SecurityFilterChain securityFilterChain(HttpSecurity http, ObjectMapper mapper,
                        AdminUserRepository repository, org.springframework.jdbc.core.JdbcTemplate jdbc,
                        vn.memay.media.MediaRecoveryMode mode, vn.memay.common.RequestLimits limits,
                        vn.memay.common.ClientAddress address,
                        @Value("${server.servlet.session.cookie.secure:true}") boolean secureCookies) throws Exception {
                if (mode.isolated()) http.addFilterAfter(new org.springframework.web.filter.OncePerRequestFilter() {
                        @Override
                        protected void doFilterInternal(jakarta.servlet.http.HttpServletRequest request,
                                HttpServletResponse response, jakarta.servlet.FilterChain chain)
                                throws IOException, jakarta.servlet.ServletException {
                                String path = request.getServletPath();
                                String method = request.getMethod();
                                boolean dryRun = method.equals("POST") && path.equals("/api/v1/admin/image-recovery/rebuild");
                                if (path.startsWith("/api/v1/admin/") && !method.equals("GET") && !method.equals("HEAD") && !dryRun) {
                                        json(response, mapper, 409, Map.of("error", "restore_isolated"));
                                        return;
                                }
                                chain.doFilter(request, response);
                        }
                }, org.springframework.security.web.access.intercept.AuthorizationFilter.class);
                return http
                                .csrf(c -> c.ignoringRequestMatchers("/api/v1/metrics/**")
                                                .csrfTokenRepository(csrfTokens(secureCookies)))
                                // A new login must not take over what an earlier one unlocked in this browser.
                                .sessionManagement(s -> s.sessionFixation(fixation -> fixation.newSession()))
                                .addFilterBefore(new SessionAccountFilter(repository),
                                                org.springframework.security.web.authentication.AnonymousAuthenticationFilter.class)
                                .addFilterBefore(new LoginLimitFilter(limits, address),
                                                org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter.class)
                                .authorizeHttpRequests(auth -> auth
                                                .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                                                .requestMatchers(HttpMethod.GET, "/actuator/health",
                                                                "/api/v1/auth/csrf")
                                                .permitAll()
                                                .requestMatchers(HttpMethod.POST, "/api/v1/auth/login").permitAll()
                                                .requestMatchers(HttpMethod.POST, "/api/v1/metrics/**").permitAll()
                                                .requestMatchers(HttpMethod.GET, "/api/v1/books", "/api/v1/books/**",
                                                                "/api/v1/combos", "/api/v1/combos/**",
                                                                "/api/v1/topics", "/api/v1/topics/**",
                                                                "/api/v1/taxonomy", "/api/v1/home", "/api/v1/contact",
                                                                "/api/v1/flash-sale", "/api/v1/cache-policy", "/api/v1/hero-banners/**", "/api/v1/sitemap",
                                                                "/api/v1/live", "/api/v1/live/**", "/api/v1/home-feedback/**")
                                                .permitAll()
                                                .requestMatchers("/api/v1/admin/owner-access", "/api/v1/admin/attendance/**", "/api/v1/admin/hero-banners", "/api/v1/admin/hero-banners/**", "/api/v1/admin/combos/uploads/**",
                                                                "/api/v1/admin/live", "/api/v1/admin/live/**",
                                                                "/api/v1/admin/home-feedback", "/api/v1/admin/home-feedback/**")
                                                .hasRole("OWNER")
                                                .requestMatchers("/api/v1/admin/orders", "/api/v1/admin/orders/**", "/api/v1/admin/dashboard").hasRole("OWNER")
                                                .requestMatchers(HttpMethod.GET, "/api/v1/admin/**")
                                                .hasAnyRole("OWNER", "STAFF")
                                                .requestMatchers("/api/v1/admin/**").hasRole("OWNER")
                                                .anyRequest().authenticated())
                                .headers(headers -> headers.addHeaderWriter((req, res) -> {
                                        boolean publicMedia = req.getMethod().equals("GET")
                                                        && (req.getRequestURI().startsWith("/api/v1/hero-banners/")
                                                                        || req.getRequestURI().startsWith("/api/v1/live/clips/")
                                                                        || req.getRequestURI().startsWith("/api/v1/home-feedback/")
                                                                        || req.getRequestURI().matches("/api/v1/combos/[^/]+/images/[0-9a-fA-F-]{36}/content"))
                                                        && (res.getStatus() == 200 || res.getStatus() == 206 || res.getStatus() == 304)
                                                        && res.getHeader("Cache-Control") != null;
                                        if (req.getRequestURI().startsWith("/api/") && !publicMedia)
                                                res.setHeader("Cache-Control", "no-store");
                                        if (req.getMethod().equals("GET") && req.getRequestURI().startsWith("/api/v1/")
                                                        && !req.getRequestURI().startsWith("/api/v1/admin/")
                                                        && !req.getRequestURI().startsWith("/api/v1/auth/")) {
                                                try {
                                                        res.setHeader("X-Memay-Server-Time",
                                                                        jdbc.queryForObject("select current_timestamp",
                                                                                        (r, n) -> r.getTimestamp(1)
                                                                                                        .toInstant()
                                                                                                        .toString()));
                                                } catch (org.springframework.dao.DataAccessException ignored) {
                                                        /*
                                                         * Failed responses do not carry a confirmed server price/time.
                                                         */ }
                                        }
                                }))
                                .requestCache(cache -> cache.disable())
                                .exceptionHandling(errors -> errors
                                                .authenticationEntryPoint((req, res, ex) -> json(res, mapper, 401,
                                                                Map.of("error", "unauthorized")))
                                                .accessDeniedHandler((req, res, ex) -> json(res, mapper, 403,
                                                                Map.of("error", ex instanceof org.springframework.security.web.csrf.CsrfException
                                                                        ? "csrf_invalid" : "forbidden"))))
                                .formLogin(login -> login.loginProcessingUrl(LoginLimitFilter.LOGIN)
                                                .successHandler((req, res, auth) -> {
                                                        AdminUser account = repository.findByEmail(auth.getName()).orElseThrow();
                                                        SessionAccountFilter.remember(req.getSession(), account);
                                                        json(res, mapper, 200, CurrentAdmin.from(account));
                                                })
                                                .failureHandler((req, res, ex) -> {
                                                        // A lookup that broke says nothing about the password.
                                                        if (!(ex instanceof org.springframework.security.authentication.InternalAuthenticationServiceException))
                                                                limits.loginFailed(address.of(req));
                                                        json(res, mapper, 401, Map.of("error", "invalid_credentials"));
                                                }))
                                .logout(logout -> logout.logoutUrl("/api/v1/auth/logout")
                                                .addLogoutHandler((req, res, auth) -> {
                                                        Cookie cookie = new Cookie("MEMAYSESSION", "");
                                                        cookie.setPath("/api");
                                                        cookie.setMaxAge(0);
                                                        cookie.setHttpOnly(true);
                                                        cookie.setSecure(req.isSecure());
                                                        cookie.setAttribute("SameSite", "Lax");
                                                        res.addCookie(cookie);
                                                })
                                                .logoutSuccessHandler((req, res, auth) -> res.setStatus(204)))
                                .build();
        }

        /** Kept in a cookie, so that asking for a token does not open a server session for an anonymous visitor. */
        private static org.springframework.security.web.csrf.CookieCsrfTokenRepository csrfTokens(boolean secure) {
                var tokens = new org.springframework.security.web.csrf.CookieCsrfTokenRepository();
                tokens.setCookieName("MEMAYCSRF");
                tokens.setCookiePath("/api");
                // The Worker and the SSR server pass on this header name only.
                tokens.setHeaderName("X-CSRF-TOKEN");
                tokens.setCookieCustomizer(cookie -> cookie.secure(secure).httpOnly(true).sameSite("Lax"));
                return tokens;
        }

        private static void json(HttpServletResponse response, ObjectMapper mapper, int status, Object body)
                        throws IOException {
                response.setStatus(status);
                response.setContentType("application/json");
                response.setHeader("Cache-Control", "no-store");
                mapper.writeValue(response.getWriter(), body);
        }
}
