package com.finpath.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

public class UserProfileDto {
    @Size(max = 120, message = "Display name must be at most 120 characters")
    private String displayName;
    private String ageRange;
    private String country;
    private String stateRegion;
    private String educationEmploymentStatus;
    private String occupation;
    private String skills;
    private String experienceLevel;
    private String interests;

    @Min(value = 0, message = "Available hours per week cannot be negative")
    @Max(value = 168, message = "Available hours per week cannot exceed 168")
    private Integer availableHoursPerWeek;

    private String equipmentResources;
    private Boolean willingnessToLearn;
    private String preferredIncomeModel;
    private Boolean onboardingCompleted;
    private String experiencedProblems;
    private String noticedProblems;
    private String targetCustomerGroup;
    private String realisticSolution;
    private Boolean spokenWithCustomers;

    public UserProfileDto() {}

    public String getDisplayName() { return displayName; }
    public void setDisplayName(String displayName) { this.displayName = displayName; }

    public String getAgeRange() { return ageRange; }
    public void setAgeRange(String ageRange) { this.ageRange = ageRange; }

    public String getCountry() { return country; }
    public void setCountry(String country) { this.country = country; }

    public String getStateRegion() { return stateRegion; }
    public void setStateRegion(String stateRegion) { this.stateRegion = stateRegion; }

    public String getEducationEmploymentStatus() { return educationEmploymentStatus; }
    public void setEducationEmploymentStatus(String educationEmploymentStatus) { this.educationEmploymentStatus = educationEmploymentStatus; }

    public String getOccupation() { return occupation; }
    public void setOccupation(String occupation) { this.occupation = occupation; }

    public String getSkills() { return skills; }
    public void setSkills(String skills) { this.skills = skills; }

    public String getExperienceLevel() { return experienceLevel; }
    public void setExperienceLevel(String experienceLevel) { this.experienceLevel = experienceLevel; }

    public String getInterests() { return interests; }
    public void setInterests(String interests) { this.interests = interests; }

    public Integer getAvailableHoursPerWeek() { return availableHoursPerWeek; }
    public void setAvailableHoursPerWeek(Integer availableHoursPerWeek) { this.availableHoursPerWeek = availableHoursPerWeek; }

    public String getEquipmentResources() { return equipmentResources; }
    public void setEquipmentResources(String equipmentResources) { this.equipmentResources = equipmentResources; }

    public Boolean getWillingnessToLearn() { return willingnessToLearn; }
    public void setWillingnessToLearn(Boolean willingnessToLearn) { this.willingnessToLearn = willingnessToLearn; }

    public String getPreferredIncomeModel() { return preferredIncomeModel; }
    public void setPreferredIncomeModel(String preferredIncomeModel) { this.preferredIncomeModel = preferredIncomeModel; }

    public Boolean getOnboardingCompleted() { return onboardingCompleted; }
    public void setOnboardingCompleted(Boolean onboardingCompleted) { this.onboardingCompleted = onboardingCompleted; }

    public String getExperiencedProblems() { return experiencedProblems; }
    public void setExperiencedProblems(String experiencedProblems) { this.experiencedProblems = experiencedProblems; }

    public String getNoticedProblems() { return noticedProblems; }
    public void setNoticedProblems(String noticedProblems) { this.noticedProblems = noticedProblems; }

    public String getTargetCustomerGroup() { return targetCustomerGroup; }
    public void setTargetCustomerGroup(String targetCustomerGroup) { this.targetCustomerGroup = targetCustomerGroup; }

    public String getRealisticSolution() { return realisticSolution; }
    public void setRealisticSolution(String realisticSolution) { this.realisticSolution = realisticSolution; }

    public Boolean getSpokenWithCustomers() { return spokenWithCustomers; }
    public void setSpokenWithCustomers(Boolean spokenWithCustomers) { this.spokenWithCustomers = spokenWithCustomers; }
}
