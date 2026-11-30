package com.example.recruitmentsystem.model;

import java.util.List;

public class User {
    private volatile List<String> skills = List.of();
    private String username;
    private String password;
    private boolean isAdmin;
    private boolean wasLocked;
    private boolean banned;
    private String userType; // "employer" or "jobseeker"
    
    // Encrypted sensitive data
    private String encryptedPersonalData; // JSON string containing sensitive info

    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }
    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }
    public boolean isAdmin() { return isAdmin; }
    public void setAdmin(boolean admin) { this.isAdmin = admin; }
    public boolean isBanned() { return banned; }
    public void setBanned(boolean banned) { this.banned = banned; }
    public boolean isWasLocked() { return wasLocked; }
    public void setWasLocked(boolean wasLocked) { this.wasLocked = wasLocked; }
    public String getUserType() { return userType; }
    public void setUserType(String userType) { this.userType = userType; }
    
    public String getEncryptedPersonalData() { return encryptedPersonalData; }
    public void setEncryptedPersonalData(String encryptedPersonalData) { this.encryptedPersonalData = encryptedPersonalData; }
    public List<String> getSkills() { return skills; }
    public void setSkills(List<String> skills) { this.skills = List.copyOf(skills); }
}
