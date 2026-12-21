//! Universal microphone control via Windows Core Audio (WASAPI) with cross-platform stub.

#[cfg(windows)]
mod windows_impl;

#[cfg(not(windows))]
mod stub;

#[cfg(windows)]
pub use windows_impl::WasapiDriver;

#[cfg(not(windows))]
pub use stub::WasapiDriver;

/// Converts a linear normalized peak (0.0..=1.0) into decibels relative to full scale (dBFS).
pub fn linear_to_dbfs(linear: f32) -> f32 {
    if linear <= 1e-6 {
        -60.0
    } else {
        (20.0 * linear.log10()).clamp(-60.0, 0.0)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn converts_linear_peak_to_dbfs() {
        assert_eq!(linear_to_dbfs(0.0), -60.0);
        assert!((linear_to_dbfs(1.0) - 0.0).abs() < 1e-4);
        assert!((linear_to_dbfs(0.5) - (-6.0206)).abs() < 0.01);
    }
}
