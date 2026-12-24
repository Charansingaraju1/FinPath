package com.finpath.dto;

import java.time.LocalDateTime;

public class UserSettingsDto {
    private Long id;
    private String theme;
    private Boolean emailNotifications;
    private Boolean privacyMode;
    private LocalDateTime updatedAt;

    public UserSettingsDto() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getTheme() { return theme; }
    public void setTheme(String theme) { this.theme = theme; }

    public Boolean getEmailNotifications() { return emailNotifications; }
    public void setEmailNotifications(Boolean emailNotifications) { this.emailNotifications = emailNotifications; }

    public Boolean getPrivacyMode() { return privacyMode; }
    public void setPrivacyMode(Boolean privacyMode) { this.privacyMode = privacyMode; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
