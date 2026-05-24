mod utils;

use wasm_bindgen::prelude::*;
use nalgebra::{Point3, Vector3};

// When the `wee_alloc` feature is enabled, use `wee_alloc` as the global
// allocator.
#[cfg(feature = "wee_alloc")]
#[global_allocator]
static ALLOC: wee_alloc::WeeAlloc = wee_alloc::WeeAlloc::INIT;

#[wasm_bindgen]
pub struct CalculationResult {
    pub volume_m3: f64,
    pub weight_kg: f64,
}

/// Simulate the photogrammetry and volume calculation pipeline.
/// In a production environment, this would take an array of image bytes,
/// perform feature matching, point cloud generation, and Delaunay triangulation.
#[wasm_bindgen]
pub fn process_stockpile(frames_count: u32, density_g_cm3: f64) -> CalculationResult {
    utils::set_panic_hook();

    // Mocking the heavy computation of Structure from Motion (SfM)
    // and Base Plane Detection.
    let mut mock_points: Vec<Point3<f64>> = Vec::new();
    
    // Simulate generating a dense point cloud based on frames
    let points_to_generate = frames_count * 1000;
    for i in 0..points_to_generate {
        // Generating some random points (mock)
        let x = (i as f64 * 0.01).sin() * 10.0;
        let y = (i as f64 * 0.01).cos() * 10.0;
        let z = (i as f64 * 0.05).sin().abs() * 5.0; // Height
        mock_points.push(Point3::new(x, y, z));
    }

    // Make the mock formula highly dynamic based on the number of frames captured
    // so it visually responds to how long the user scanned the pile.
    let simulated_area_m2 = 10.0 + (frames_count as f64 * 2.5); // Grows with more frames
    let simulated_height_m = 1.0 + (frames_count as f64 * 0.15); // Grows slightly with frames
    
    let mut calculated_volume_m3 = simulated_area_m2 * simulated_height_m;
    
    // Add a bit of pseudo-random noise to make it feel organic
    let noise = (frames_count as f64 * 0.42).sin() * 5.0;
    calculated_volume_m3 += noise;
    
    // Ensure volume is never negative or zero
    if calculated_volume_m3 <= 0.0 {
        calculated_volume_m3 = 5.0;
    }

    // Convert density: 1 g/cm³ = 1000 kg/m³
    let density_kg_m3 = density_g_cm3 * 1000.0;

    // Calculate weight
    let weight_kg = calculated_volume_m3 * density_kg_m3;

    CalculationResult {
        volume_m3: calculated_volume_m3,
        weight_kg,
    }
}
