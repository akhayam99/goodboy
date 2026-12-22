pub const THREADS: usize = 4;

pub fn limit_threads(count: usize) {
    std::env::set_var("VECLIB_MAXIMUM_THREADS", count.to_string());
    let pool = rayon::ThreadPoolBuilder::new().num_threads(count);
    if pool.build_global().is_err() {
        std::env::set_var("RAYON_NUM_THREADS", count.to_string());
    }
}
