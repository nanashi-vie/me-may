package vn.memay.taxonomy;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "topic")
public class Topic {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(nullable = false, length = 100)
    public String name;

    @Column(nullable = false, unique = true, length = 120)
    public String slug;

    @Column(length = 500)
    public String description;

    @Column(name = "cover_book_copy_id")
    public Long coverBookCopyId;

    @Column(nullable = false)
    public Integer sortOrder;

    @Column(nullable = false)
    public Boolean active;

    @Column(nullable = false)
    public Boolean featuredOnHome;

    @Version
    @Column(nullable = false)
    public Long version;

    @Column(nullable = false)
    public Instant createdAt;

    @Column(nullable = false)
    public Instant updatedAt;
}
