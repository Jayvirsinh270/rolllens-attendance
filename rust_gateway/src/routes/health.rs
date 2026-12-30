use axum::{extract::State, Json};
use serde_json::{json, Value};

use crate::state::AppState;

/// GET /health — checks gateway + upstream Python FastAPI AI service.
pub async fn health_check(State(state): State<AppState>) -> Json<Value> {
    let upstream_url = format!("{}/health", state.ai_service_url);
    let upstream_status = match state.http_client.get(&upstream_url).send().await {
        Ok(resp) if resp.status().is_success() => {
            resp.json::<Value>().await.unwrap_or_else(|_| json!({"status": "ok"}))
        }
        Ok(resp) => json!({
            "status": "degraded",
            "http_status": resp.status().as_u16()
        }),
        Err(err) => json!({
            "status": "unreachable",
            "error": err.to_string()
        }),
    };

    Json(json!({
        "gateway": "ok",
        "service": "rolllens-rust-gateway",
        "ai_service": upstream_status
    }))
}
