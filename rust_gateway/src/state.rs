//! Shared application state for the Rust gateway.

use reqwest::Client;
use tokio::sync::broadcast;

#[derive(Clone)]
pub struct AppState {
    pub http_client: Client,
    pub ai_service_url: String,
    /// Broadcast channel for real-time attendance updates pushed to WebSocket clients.
    pub attendance_tx: broadcast::Sender<String>,
}

impl AppState {
    pub fn new(ai_service_url: String) -> Self {
        let (attendance_tx, _) = broadcast::channel(128);
        let http_client = Client::builder()
            .timeout(std::time::Duration::from_secs(60))
            .build()
            .expect("Failed to build HTTP client");

        Self {
            http_client,
            ai_service_url,
            attendance_tx,
        }
    }
}
