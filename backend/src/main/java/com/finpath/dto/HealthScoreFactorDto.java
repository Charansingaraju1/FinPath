package com.finpath.dto;

public class HealthScoreFactorDto {
    private String name;
    private int score;
    private int maxScore;
    private String status;
    private String explanation;

    public HealthScoreFactorDto() {}

    public HealthScoreFactorDto(String name, int score, int maxScore, String status, String explanation) {
        this.name = name;
        this.score = score;
        this.maxScore = maxScore;
        this.status = status;
        this.explanation = explanation;
    }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public int getScore() { return score; }
    public void setScore(int score) { this.score = score; }

    public int getMaxScore() { return maxScore; }
    public void setMaxScore(int maxScore) { this.maxScore = maxScore; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getExplanation() { return explanation; }
    public void setExplanation(String explanation) { this.explanation = explanation; }
}
