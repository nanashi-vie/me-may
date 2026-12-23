package vn.memay.support;

import ch.qos.logback.classic.*;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import java.util.*;
import org.slf4j.LoggerFactory;

/** Statements sent to PostgreSQL by JdbcTemplate and Hibernate while it is open, read from their debug logs. */
public class SqlCount implements AutoCloseable {
    private final List<Logger> loggers = List.of("org.springframework.jdbc.core.JdbcTemplate", "org.hibernate.SQL").stream()
            .map(name -> (Logger) LoggerFactory.getLogger(name)).toList();
    private final List<Level> levels = loggers.stream().map(Logger::getLevel).toList();
    private final ListAppender<ILoggingEvent> log = new ListAppender<>();

    public SqlCount() {
        log.start();
        for (var logger : loggers) {
            logger.setAdditive(false);
            logger.setLevel(Level.DEBUG);
            logger.addAppender(log);
        }
    }

    public List<String> statements() {
        return List.copyOf(log.list).stream().map(ILoggingEvent::getFormattedMessage)
                .filter(m -> !m.startsWith("Executing prepared SQL query") && !m.startsWith("Executing prepared SQL update")
                        && !m.startsWith("Executing SQL batch update"))
                .toList();
    }

    @Override public void close() {
        for (int i = 0; i < loggers.size(); i++) {
            loggers.get(i).detachAppender(log);
            loggers.get(i).setLevel(levels.get(i));
            loggers.get(i).setAdditive(true);
        }
        log.stop();
    }
}
