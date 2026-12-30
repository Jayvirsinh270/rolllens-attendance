use axum::{
    body::Body,
    extract::{Request, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
};
use serde_json::Value;

use crate::state::AppState;

/// Forwards /api/* requests to Python FastAPI (:8000).
/// On successful classroom face scans, broadcasts live attendance updates over WebSocket.
pub async fn forward_to_ai(
    State(state): State<AppState>,
    req: Request,
) -> Result<Response, StatusCode> {
    let method = req.method().clone();
    let path_and_query = req
        .uri()
        .path_and_query()
        .map(|pq| pq.as_str())
        .unwrap_or(req.uri().path())
        .to_string();

    let target_url = format!("{}{}", state.ai_service_url, path_and_query);
    let headers = req.headers().clone();

    let body_bytes = axum::body::to_bytes(req.into_body(), 20 * 1024 * 1024)
        .await
        .map_err(|_| StatusCode::PAYLOAD_TOO_LARGE)?;

    let mut upstream_req = state
        .http_client
        .request(method, &target_url)
        .body(body_bytes);

    if let Some(ct) = headers.get(axum::http::header::CONTENT_TYPE) {
        upstream_req = upstream_req.header(reqwest::header::CONTENT_TYPE, ct.as_bytes());
    }
    if let Some(auth) = headers.get(axum::http::header::AUTHORIZATION) {
        upstream_req = upstream_req.header(reqwest::header::AUTHORIZATION, auth.as_bytes());
    }

    let upstream_resp = upstream_req
        .send()
        .await
        .map_err(|_| StatusCode::BAD_GATEWAY)?;

    let status = StatusCode::from_u16(upstream_resp.status().as_u16())
        .unwrap_or(StatusCode::INTERNAL_SERVER_ERROR);

    let mut resp_headers = HeaderMap::new();
    if let Some(ct) = upstream_resp.headers().get(reqwest::header::CONTENT_TYPE) {
        if let Ok(val) = axum::http::HeaderValue::from_bytes(ct.as_bytes()) {
            resp_headers.insert(axum::http::header::CONTENT_TYPE, val);
        }
    }

    let resp_bytes = upstream_resp
        .bytes()
        .await
        .map_err(|_| StatusCode::BAD_GATEWAY)?;

    // Broadcast live attendance event if a classroom scan succeeded
    if status.is_success() && path_and_query.starts_with("/api/classroom_face_scan") {
        if let Ok(json_val) = serde_json::from_slice::<Value>(&resp_bytes) {
            if json_val.get("success").and_then(|v| v.as_bool()) == Some(true) {
                let event = serde_json::json!({
                    "event": "classroom_scan",
                    "detected_count": json_val.get("detected_count").unwrap_or(&Value::from(0)),
                    "recognized_count": json_val.get("recognized_count").unwrap_or(&Value::from(0)),
                    "recognized_students": json_val.get("recognized_students").unwrap_or(&Value::Array(vec![])),
                });
                let _ = state.attendance_tx.send(event.to_string());
            }
        }
    }

    Ok((status, resp_headers, Body::from(resp_bytes)).into_response())
}
