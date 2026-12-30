fn main() {
    goodboy_desktop_lib::keep_libraries_to_the_system();
    std::process::exit(goodboy_desktop_lib::run_agent_program());
}
