//! main.rs — RollLens Rust Axum Gateway (Phase 3)
//!
//! Runs on 0.0.0.0:8080 and forwards /api/* to Python FastAPI (http://127.0.0.1:8000),
//! while providing a live WebSocket feed at /ws/attendance.

mod routes;
mod state;

use std::net::SocketAddr;
use std::path::PathBuf;
use axum::{routing::{any, get}, Router};
use tower_http::{
    cors::{Any, CorsLayer},
    services::{ServeDir, ServeFile},
    trace::TraceLayer,
};
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

use state::AppState;

#[tokio::main]
async fn main() {
    tracing_subscriber::registry()
        .with(tracing_subscriber::EnvFilter::try_from_default_env().unwrap_or_else(|_| "info".into()))
        .with(tracing_subscriber::fmt::layer())
        .init();

    let ai_service_url = std::env::var("AI_SERVICE_URL")
        .unwrap_or_else(|_| "http://127.0.0.1:8000".to_string());
    let port: u16 = std::env::var("GATEWAY_PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(8080);

    let state = AppState::new(ai_service_url.clone());

    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    let frontend_dir = std::env::var("FRONTEND_DIR")
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from("../frontend"));
    let index_file = frontend_dir.join("index.html");

    let app = Router::new()
        .route("/health", get(routes::health::health_check))
        .route("/ws/attendance", get(routes::ws::attendance_ws))
        .route("/api/*path", any(routes::proxy::forward_to_ai))
        .route("/uploads/*path", any(routes::proxy::forward_to_ai))
        .fallback_service(ServeDir::new(&frontend_dir).not_found_service(ServeFile::new(index_file)))
        .layer(cors)
        .layer(TraceLayer::new_for_http())
        .with_state(state);

    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    tracing::info!("RollLens Rust Gateway listening on http://{}", addr);
    tracing::info!("Serving Frontend from {:?}", frontend_dir);
    tracing::info!("Proxying /api/* & /uploads/* -> {}", ai_service_url);

    let listener = tokio::net::TcpListener::bind(addr).await.unwrap();
    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await
        .unwrap();
}

async fn shutdown_signal() {
    let _ = tokio::signal::ctrl_c().await;
    tracing::info!("Ctrl+C received — shutting down RollLens Rust Gateway cleanly.");
}
