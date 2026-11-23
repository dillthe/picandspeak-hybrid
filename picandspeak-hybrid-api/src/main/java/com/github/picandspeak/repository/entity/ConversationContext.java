package com.github.picandspeak.repository.entity;
import com.fasterxml.jackson.annotation.JsonManagedReference;
import jakarta.persistence.*;
import lombok.*;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "conversation_context")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ConversationContext {

    @Id
    @Column(name = "conversation_id", nullable = false, unique = true)
    private String conversationId;


    @Column(name = "title")
    private String title;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private UserEntity user;


    @JsonManagedReference
    @OneToMany(mappedBy = "conversationContext", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ExchangeEntity> history = new ArrayList<>();


    public void updateTitle(String title) {
        this.title = title;
    }
}