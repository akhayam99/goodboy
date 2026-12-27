use std::ffi::{CStr, CString};

use objc2::rc::{autoreleasepool, Retained};
use objc2::runtime::AnyObject;
use objc2::{class, msg_send};

#[link(name = "Foundation", kind = "framework")]
extern "C" {}

const CORE_SUITE: u32 = u32::from_be_bytes(*b"aevt");
const RUN: u32 = u32::from_be_bytes(*b"oapp");
const DIRECT: u32 = u32::from_be_bytes(*b"----");
const SAME_PROCESS: i16 = 0;
const ANY_ANSWER: i32 = 0;
const NO_NUMBER: i32 = -1;

fn string(value: &str) -> Option<Retained<AnyObject>> {
    let value = CString::new(value).ok()?;
    unsafe { msg_send![class!(NSString), stringWithUTF8String: value.as_ptr()] }
}

fn text_of(value: &AnyObject) -> Option<String> {
    let bytes: *const std::ffi::c_char = unsafe { msg_send![value, UTF8String] };
    if bytes.is_null() {
        return None;
    }
    Some(
        unsafe { CStr::from_ptr(bytes) }
            .to_string_lossy()
            .into_owned(),
    )
}

fn fault_number(error: Option<Retained<AnyObject>>) -> i32 {
    let number = error.and_then(|error| {
        let key = string("NSAppleScriptErrorNumber")?;
        let found: Option<Retained<AnyObject>> = unsafe { msg_send![&*error, objectForKey: &*key] };
        found
    });
    number.map_or(NO_NUMBER, |number| unsafe { msg_send![&*number, intValue] })
}

fn event_with(args: &[String]) -> Option<Retained<AnyObject>> {
    let list: Retained<AnyObject> =
        unsafe { msg_send![class!(NSAppleEventDescriptor), listDescriptor] };
    for (place, arg) in args.iter().enumerate() {
        let arg = string(arg)?;
        let arg: Option<Retained<AnyObject>> =
            unsafe { msg_send![class!(NSAppleEventDescriptor), descriptorWithString: &*arg] };
        let place = isize::try_from(place + 1).ok()?;
        let _: () = unsafe { msg_send![&*list, insertDescriptor: &*arg?, atIndex: place] };
    }
    let nobody: Option<Retained<AnyObject>> =
        unsafe { msg_send![class!(NSAppleEventDescriptor), nullDescriptor] };
    let event: Option<Retained<AnyObject>> = unsafe {
        msg_send![
            class!(NSAppleEventDescriptor),
            appleEventWithEventClass: CORE_SUITE,
            eventID: RUN,
            targetDescriptor: &*nobody?,
            returnID: SAME_PROCESS - 1,
            transactionID: ANY_ANSWER
        ]
    };
    let event = event?;
    let _: () = unsafe { msg_send![&*event, setParamDescriptor: &*list, forKeyword: DIRECT] };
    Some(event)
}

pub fn run(text: &str, args: &[String]) -> Result<String, i32> {
    autoreleasepool(|_| {
        let source = string(text).ok_or(NO_NUMBER)?;
        let script: Option<Retained<AnyObject>> = unsafe {
            let made: *mut AnyObject = msg_send![class!(NSAppleScript), alloc];
            let made: *mut AnyObject = msg_send![made, initWithSource: &*source];
            Retained::from_raw(made)
        };
        let script = script.ok_or(NO_NUMBER)?;
        let event = event_with(args).ok_or(NO_NUMBER)?;
        let mut error: *mut AnyObject = std::ptr::null_mut();
        let answer: Option<Retained<AnyObject>> =
            unsafe { msg_send![&*script, executeAppleEvent: &*event, error: &raw mut error] };
        let Some(answer) = answer else {
            return Err(fault_number(unsafe { Retained::retain(error) }));
        };
        let said: Option<Retained<AnyObject>> = unsafe { msg_send![&*answer, stringValue] };
        Ok(said.and_then(|said| text_of(&said)).unwrap_or_default())
    })
}

#[cfg(test)]
mod tests {
    use std::sync::{Mutex, MutexGuard, PoisonError};

    use super::*;

    static ONE_AT_A_TIME: Mutex<()> = Mutex::new(());

    fn turn() -> MutexGuard<'static, ()> {
        ONE_AT_A_TIME.lock().unwrap_or_else(PoisonError::into_inner)
    }

    const ECHO: &str = "on run argv\nset AppleScript's text item delimiters to \"|\"\nreturn ((count of argv) as text) & \"|\" & (argv as text)\nend run";

    #[test]
    fn arguments_arrive_as_data_and_never_as_code() {
        let _turn = turn();
        let args = [
            "è \"quoted\" & (do shell script \"exit 1\")".to_string(),
            "-l".to_string(),
            "line\nbreak".to_string(),
        ];
        assert_eq!(run(ECHO, &args).unwrap(), format!("3|{}", args.join("|")));
    }

    #[test]
    fn a_fault_gives_its_number() {
        let _turn = turn();
        assert_eq!(
            run("on run argv\nerror number -1712\nend run", &[]),
            Err(-1712)
        );
        assert!(run("on run argv\nreturn (", &[]).is_err());
    }

    #[test]
    fn a_long_answer_comes_back_whole() {
        let _turn = turn();
        let long = "on run argv\nset out to item 1 of argv\nrepeat 14 times\nset out to out & out\nend repeat\nreturn out\nend run";
        let found = run(long, &["0123456789abcdef".to_string()]).unwrap();
        assert_eq!(found.len(), 16 << 14);
    }
}
