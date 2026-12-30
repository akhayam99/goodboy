#[cfg(unix)]
#[path = "token_door/fifo.rs"]
mod system;
#[cfg(windows)]
#[path = "token_door/pipe.rs"]
mod system;

pub(super) struct TokenDoor(system::Door);

impl TokenDoor {
    pub(super) fn open(token: &str) -> std::io::Result<Self> {
        system::Door::open(format!("{token}\n")).map(Self)
    }

    #[cfg(test)]
    pub(super) fn address(&self) -> String {
        self.0.address()
    }

    pub(super) fn helper(&self, helper: &str) -> String {
        let address = self.0.address().replace('\'', r"'\''");
        format!("!f() {{ IFS= read -r token < '{address}'; GH_TOKEN=\"$token\" GITHUB_TOKEN= {helper} \"$@\"; }}; f")
    }
}
