#[cfg(target_os = "macos")]
mod helper {
    use goodboy_mail::apples_mail::{who_answers_as_mail, Running};
    use goodboy_mail::own_check::{is_inside_another_app, is_on_its_own, leave_nothing_open};
    use goodboy_mail::permission::quiet_status;
    use goodboy_mail::present::tell_macos_we_started;
    use goodboy_mail::script;
    use goodboy_mail::serve::{serve, Mail};
    use goodboy_mail_wire::rule::{app_rule, is_line_name};

    const ONLY_STATUS: &str = "--status";

    struct MailApp;

    impl Mail for MailApp {
        fn running(&self) -> Running {
            who_answers_as_mail()
        }

        fn status(&self) -> i32 {
            quiet_status()
        }

        fn run(&self, text: &str, args: &[String]) -> Result<String, i32> {
            script::run(text, args)
        }
    }

    pub fn start() {
        let args: Vec<String> = std::env::args().skip(1).collect();
        let [only] = args.as_slice() else {
            return;
        };
        if only == ONLY_STATUS {
            println!("{}", quiet_status());
            return;
        }
        leave_nothing_open();
        let is_alone = std::env::current_exe()
            .is_ok_and(|program| !is_inside_another_app(&program))
            && is_on_its_own();
        if !is_alone || !is_line_name(only) {
            return;
        }
        tell_macos_we_started();
        let _ = serve(only, &app_rule(), &MailApp);
    }
}

fn main() {
    #[cfg(target_os = "macos")]
    helper::start();
}
