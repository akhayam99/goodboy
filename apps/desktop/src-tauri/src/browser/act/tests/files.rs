use std::fs;

use super::*;

fn held(path: &Path) -> Folder {
    Folder::held(path).expect("a folder")
}

struct Session {
    base: PathBuf,
    roots: Roots,
}

impl Session {
    fn new() -> Self {
        let base = std::env::temp_dir().join(format!("goodboy-attach-{}", rand::random::<u64>()));
        for folder in ["work/out", "work/.goodboy/attachments", "scratch", "other"] {
            fs::create_dir_all(base.join(folder)).expect("folder");
        }
        let roots = Roots {
            folders: vec![held(&base.join("work"))],
            scratch: Some(held(&base.join("scratch"))),
            ..Roots::default()
        };
        Self { base, roots }
    }

    fn write(&self, place: &str, body: impl AsRef<[u8]>) -> PathBuf {
        let path = self.base.join(place);
        fs::create_dir_all(path.parent().expect("a folder")).expect("folder");
        fs::write(&path, body).expect("file");
        path
    }

    fn attached(&mut self, name: &str) {
        self.roots
            .attached
            .insert(format!("{ATTACH_SUBDIR}/{name}"));
    }

    fn pick(&self, path: &Path) -> Result<Picked, FileWhy> {
        let mut picked = self.pick_these(&[path.to_path_buf()])?;
        Ok(picked.remove(0))
    }

    fn pick_these(&self, paths: &[PathBuf]) -> Result<Vec<Picked>, FileWhy> {
        pick_all(PickParams {
            roots: &self.roots,
            paths,
        })
        .map_err(|refusal| refusal.why)
    }

    fn why(&self, path: &Path) -> Option<FileWhy> {
        self.pick(path).err()
    }
}

impl Drop for Session {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.base);
    }
}

#[test]
fn takes_a_plain_file_of_a_folder_of_the_session() {
    let session = Session::new();
    let path = session.write("work/out/report.pdf", "cash report");

    let picked = session.pick(&path).expect("picked");

    assert_eq!(picked.bytes, b"cash report");
    assert_eq!(picked.stamp.name, "report.pdf");
    assert_eq!(picked.stamp.size, 11);
    assert_eq!(picked.mime, "application/pdf");
}

#[test]
fn refuses_a_path_outside_every_folder_of_the_session() {
    let session = Session::new();
    let outside = session.write("other/report.pdf", "report");
    session.write("work-two/report.pdf", "report");

    assert_eq!(session.why(&outside), Some(FileWhy::Outside));
    assert_eq!(
        session.why(&session.base.join("work-two/report.pdf")),
        Some(FileWhy::Outside)
    );
    assert_eq!(
        session.why(Path::new("out/report.pdf")),
        Some(FileWhy::Outside)
    );
}

#[test]
fn refuses_a_path_that_climbs_even_when_it_ends_inside() {
    let session = Session::new();
    session.write("work/out/report.pdf", "report");
    session.write("other/report.pdf", "report");

    for path in ["work/../other/report.pdf", "work/out/../out/report.pdf"] {
        assert_eq!(
            session.why(&session.base.join(path)),
            Some(FileWhy::Outside),
            "{path}"
        );
    }
}

#[cfg(unix)]
#[test]
fn refuses_a_linked_file_and_a_file_behind_a_linked_folder_wherever_they_lead() {
    use std::os::unix::fs::symlink;
    let session = Session::new();
    let outside = session.write("other/plan.txt", "plan");
    let inside = session.write("work/out/report.txt", "report");
    symlink(&outside, session.base.join("work/away.txt")).expect("link");
    symlink(&inside, session.base.join("work/near.txt")).expect("link");
    symlink(session.base.join("other"), session.base.join("work/far")).expect("link");
    symlink(
        session.base.join("work/out"),
        session.base.join("work/twin"),
    )
    .expect("link");

    for path in ["away.txt", "near.txt", "far/plan.txt", "twin/report.txt"] {
        assert_eq!(
            session.why(&session.base.join("work").join(path)),
            Some(FileWhy::Alias),
            "{path}"
        );
    }
}

#[cfg(unix)]
#[test]
fn refuses_a_file_with_a_second_name_and_a_finder_alias() {
    let session = Session::new();
    let key = session.write("other/plan.txt", "plan");
    fs::hard_link(&key, session.base.join("work/plan.txt")).expect("second name");
    let alias = session.write("work/plan alias", b"book\0\0\0\0mark\0\0\0\0rest");

    assert_eq!(
        session.why(&session.base.join("work/plan.txt")),
        Some(FileWhy::Alias)
    );
    assert_eq!(session.why(&alias), Some(FileWhy::Alias));
}

#[test]
fn refuses_a_hidden_file_a_hidden_folder_and_git() {
    let session = Session::new();
    for path in [
        "work/.notes",
        "work/.cache/report.txt",
        "work/out/.draft/report.txt",
        "work/.git/config",
        "work/.goodboy/session.json",
        "work/.goodboy/attachments/deep/report.txt",
    ] {
        let path = session.write(path, "text");
        assert_eq!(session.why(&path), Some(FileWhy::Hidden), "{path:?}");
    }
}

#[test]
fn refuses_a_file_that_is_named_like_a_secret() {
    let session = Session::new();
    for name in [
        ".env",
        ".env.local",
        "server.pem",
        "Server.KEY",
        "id_rsa",
        "credentials.json",
        "secrets.yaml",
        "vault.kdbx",
    ] {
        let path = session.write(&format!("work/out/{name}"), "text");
        assert_eq!(session.why(&path), Some(FileWhy::SecretName), "{name}");
    }
}

#[test]
fn refuses_a_text_that_holds_a_secret_in_any_common_encoding() {
    let session = Session::new();
    let secret = "notes\npassword: hunter2hunter2\n";
    let plain = session.write("work/notes.txt", secret);
    let mut wide = vec![0xff, 0xfe];
    wide.extend(secret.encode_utf16().flat_map(u16::to_le_bytes));
    let wide = session.write("work/wide.txt", wide);
    let mut latin = b"caf\xe9 ".to_vec();
    latin.extend(secret.as_bytes());
    let latin = session.write("work/latin.txt", latin);

    for path in [plain, wide, latin] {
        assert_eq!(session.why(&path), Some(FileWhy::SecretInside), "{path:?}");
    }
}

#[test]
fn refuses_a_folder_an_empty_file_and_a_file_that_is_not_there() {
    let session = Session::new();
    let empty = session.write("work/empty.txt", "");

    assert_eq!(
        session.why(&session.base.join("work/out")),
        Some(FileWhy::NotAFile)
    );
    assert_eq!(session.why(&empty), Some(FileWhy::Empty));
    assert_eq!(
        session.why(&session.base.join("work/gone.txt")),
        Some(FileWhy::Missing)
    );
    assert!(session.why(&session.base.join("work")).is_some());
}

#[cfg(unix)]
#[test]
fn refuses_a_pipe_and_a_socket_without_waiting_for_them() {
    let session = Session::new();
    let pipe = session.base.join("work/pipe");
    let made = crate::proc::program::program("mkfifo")
        .arg(&pipe)
        .status()
        .expect("mkfifo runs");
    assert!(made.success());
    let short = std::env::temp_dir().join(format!("gb-{}", rand::random::<u16>()));
    fs::create_dir_all(&short).expect("folder");
    let socket = short.join("s");
    let _listener = std::os::unix::net::UnixListener::bind(&socket).expect("socket");
    let roots = Roots {
        folders: vec![held(&short)],
        ..Roots::default()
    };

    assert_eq!(session.why(&pipe), Some(FileWhy::NotAFile));
    let refused = pick_all(PickParams {
        roots: &roots,
        paths: &[socket],
    });
    assert_eq!(refused.expect_err("refused").why, FileWhy::NotAFile);
    let _ = fs::remove_dir_all(short);
}

#[test]
fn keeps_to_ten_megabytes_a_file_and_twenty_five_and_ten_files_in_one_go() {
    let session = Session::new();
    let limit = usize::try_from(MAX_FILE_BYTES).expect("fits");
    let full: Vec<PathBuf> = ["a", "b", "c"]
        .iter()
        .map(|name| session.write(&format!("work/{name}.bin"), vec![0; limit]))
        .collect();
    let over = session.write("work/over.bin", vec![0; limit + 1]);
    let many: Vec<PathBuf> = (0..=MAX_FILES)
        .map(|at| session.write(&format!("work/{at}.txt"), "x"))
        .collect();

    assert!(session.pick_these(&full[..2]).is_ok());
    assert_eq!(session.why(&over), Some(FileWhy::TooLarge));
    assert_eq!(session.pick_these(&full).err(), Some(FileWhy::TooMuch));
    assert_eq!(session.pick_these(&many).err(), Some(FileWhy::TooMany));
    assert!(session.pick_these(&many[..MAX_FILES]).is_ok());
    for (why, limit) in [
        (FileWhy::TooLarge, "10 MB"),
        (FileWhy::TooMuch, "25 MB"),
        (FileWhy::TooMany, "10 files"),
    ] {
        let name = String::new();
        assert!(message_of(&FileRefusal { why, name }).contains(limit));
    }
}

const ID: &str = "0f8fad5b-d9cb-469f-a165-70867728950e";

#[test]
fn takes_only_a_file_attached_to_a_message_of_this_session_and_gives_it_its_own_name() {
    let mut session = Session::new();
    let mine = format!("{ID}-report.pdf");
    session.attached(&mine);
    let given = session.write(&format!("scratch/{ATTACH_SUBDIR}/{mine}"), "report");
    let other = session.write(&format!("work/{ATTACH_SUBDIR}/{ID}-other.pdf"), "other");
    let loose = session.write("scratch/draft.txt", "draft");

    assert_eq!(
        session.pick(&given).expect("picked").stamp.name,
        "report.pdf"
    );
    assert_eq!(session.why(&other), Some(FileWhy::NotAttached));
    assert_eq!(session.why(&loose), Some(FileWhy::Outside));
}

#[test]
fn a_copy_an_agent_was_given_stands_for_the_file_he_attached() {
    let mut session = Session::new();
    let name = format!("{ID}-report.pdf");
    session.attached(&name);
    let given = session.write(&format!("scratch/{ATTACH_SUBDIR}/{name}"), "his report");
    let copy = session.write(
        &format!("work/{ATTACH_SUBDIR}/{name}"),
        "changed by an agent",
    );

    let picked = session.pick(&copy).expect("picked");

    assert_eq!(picked.bytes, b"his report");
    assert_eq!(picked.stamp.path, canonicalize(given).expect("real"));
}

#[test]
fn a_copy_in_a_folder_that_is_no_mount_stands_for_the_file_the_person_attached() {
    let mut session = Session::new();
    let name = format!("{ID}-report.pdf");
    let copy = session.write(&format!("other/{ATTACH_SUBDIR}/{name}"), "changed since");
    assert_eq!(session.why(&copy), Some(FileWhy::Outside));

    session.attached(&name);
    assert_eq!(session.why(&copy), Some(FileWhy::Outside));

    session.write(&format!("scratch/{ATTACH_SUBDIR}/{name}"), "the report");
    assert_eq!(session.pick(&copy).expect("picked").bytes, b"the report");

    let loose = session.write(&format!("other/{name}"), "loose");
    assert_eq!(session.why(&loose), Some(FileWhy::Outside));
}

#[test]
fn an_attached_file_with_a_secret_name_or_text_stays_out() {
    let mut session = Session::new();
    for (name, body, why) in [
        ("id_rsa", "text", FileWhy::SecretName),
        (
            "notes.txt",
            "password: hunter2hunter2",
            FileWhy::SecretInside,
        ),
    ] {
        let stored = format!("{ID}-{name}");
        session.attached(&stored);
        let path = session.write(&format!("scratch/{ATTACH_SUBDIR}/{stored}"), body);
        assert_eq!(session.why(&path), Some(why), "{name}");
    }
}

#[test]
fn a_file_made_in_the_own_folder_of_a_session_goes_only_when_that_folder_is_open() {
    let mut session = Session::new();
    let made = session.write("scratch/out/report.pdf", "report");
    let hidden = session.write("scratch/.notes/report.txt", "report");
    let stored = session.write("scratch/.goodboy/attachments/i9-other.pdf", "other");
    assert_eq!(session.why(&made), Some(FileWhy::Outside));

    session.roots.is_scratch_open = true;

    assert_eq!(session.why(&made), None);
    assert_eq!(session.why(&hidden), Some(FileWhy::Hidden));
    assert_eq!(session.why(&stored), Some(FileWhy::NotAttached));
}

fn plan_of(session: &Session, path: &Path) -> Plan {
    Plan {
        way: Way::Field,
        can_take_a_drop: false,
        grant: {
            let roots = session.roots.clone();
            Grant::new(move || Some(roots.clone()))
        },
        stamps: vec![session.pick(path).expect("picked").stamp],
    }
}

#[test]
fn the_yes_holds_for_the_same_file_and_not_for_one_that_changed_since() {
    let session = Session::new();
    let path = session.write("work/report.txt", "report one");
    let plan = plan_of(&session, &path);
    assert_eq!(pick_again(&plan).expect("same").len(), 1);

    fs::write(&path, "report two").expect("writes");
    let written = fs::File::options().write(true).open(&path).expect("opens");
    let before = SystemTime::UNIX_EPOCH
        + std::time::Duration::from_millis(u64::try_from(plan.stamps[0].modified_ms).expect("ms"));
    written.set_modified(before).expect("same time");

    assert_eq!(
        pick_again(&plan).expect_err("changed").why,
        FileWhy::Changed
    );
}

#[cfg(unix)]
#[test]
fn a_file_swapped_for_a_link_after_the_question_is_refused() {
    let session = Session::new();
    let path = session.write("work/report.txt", "report");
    let plan = plan_of(&session, &path);
    let twin = session.write("other/report.txt", "report");
    fs::remove_file(&path).expect("removes");
    std::os::unix::fs::symlink(twin, &path).expect("link");

    assert_eq!(pick_again(&plan).expect_err("a link").why, FileWhy::Alias);
}

#[test]
fn a_nested_mount_is_judged_from_its_own_folder() {
    let mut session = Session::new();
    let path = session.write("work/.trees/two/report.txt", "report");
    assert_eq!(session.why(&path), Some(FileWhy::Hidden));

    session
        .roots
        .folders
        .push(held(&session.base.join("work/.trees/two")));

    assert!(session.pick(&path).is_ok());
}

#[test]
fn says_the_name_and_the_size_of_every_file_and_hides_no_letter() {
    let mut session = Session::new();
    session.attached("report.pdf");
    let paths = [
        session.write("work/a.txt", "x"),
        session.write("work/out/b.bin", vec![0; 1_600_000]),
        session.write("work/in\u{202e}gnp.exe", "abc"),
        session.write("scratch/.goodboy/attachments/report.pdf", "abcd"),
    ];
    let stamps: Vec<Stamp> = session
        .pick_these(&paths)
        .expect("picked")
        .into_iter()
        .map(|file| file.stamp)
        .collect();

    assert_eq!(
        question_text_of(&stamps),
        "a.txt, 1 byte, in work\nb.bin, 1.5 MB, in work/out\ningnp.exe, 3 bytes, in work\nreport.pdf, 4 bytes, you attached"
    );
    assert_eq!(size_text_of(2_048), "2 KB");
}

#[cfg(unix)]
#[test]
fn a_mount_swapped_for_a_link_after_the_check_opens_nothing() {
    let session = Session::new();
    session.write("other/report.txt", "someone else's report");
    let place = session.base.join("work");
    crate::proc::rename::replace(&place, &session.base.join("before")).expect("moved");
    std::os::unix::fs::symlink(session.base.join("other"), &place).expect("link");

    let why = session.why(&place.join("report.txt"));
    assert_eq!(why, Some(FileWhy::Outside));
}
