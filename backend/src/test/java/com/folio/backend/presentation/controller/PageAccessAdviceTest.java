package com.folio.backend.presentation.controller;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertEquals;

class PageAccessAdviceTest {
    private final PageAccessAdvice advice = new PageAccessAdvice();

    @Test
    void preservesConflictStatusAndMessage() {
        var response = advice.statusError(new ResponseStatusException(HttpStatus.CONFLICT, "E-mail já cadastrado"));
        assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
        assertEquals("E-mail já cadastrado", response.getBody().get("message"));
    }

    @Test
    void preservesInvalidCredentialsStatusAndMessage() {
        var response = advice.statusError(new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Credenciais inválidas"));
        assertEquals(HttpStatus.UNAUTHORIZED, response.getStatusCode());
        assertEquals("Credenciais inválidas", response.getBody().get("message"));
    }
}
