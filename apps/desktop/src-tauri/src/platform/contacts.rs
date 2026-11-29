use std::ffi::{c_void, CString};
use std::sync::mpsc;
use std::time::Duration;

use block2::RcBlock;
use objc2::rc::{autoreleasepool, Retained};
use objc2::runtime::{AnyObject, Bool};
use objc2::{class, msg_send};

#[link(name = "Contacts", kind = "framework")]
extern "C" {}

const ENTITY_TYPE_CONTACTS: isize = 0;
const THUMBNAIL_KEY: &str = "thumbnailImageData";
const MAX_THUMBNAIL_BYTES: usize = 512 * 1024;

pub(crate) fn authorization_status() -> isize {
    unsafe {
        msg_send![class!(CNContactStore), authorizationStatusForEntityType: ENTITY_TYPE_CONTACTS]
    }
}

fn new_store() -> Option<Retained<AnyObject>> {
    unsafe { msg_send![class!(CNContactStore), new] }
}

pub(crate) fn request_access(wait: Duration) -> Option<bool> {
    let store = new_store()?;
    let (sender, receiver) = mpsc::sync_channel(1);
    let handler = RcBlock::new(move |is_granted: Bool, _error: *mut AnyObject| {
        let _ = sender.try_send(is_granted.as_bool());
    });
    let _: () = unsafe {
        msg_send![&*store, requestAccessForEntityType: ENTITY_TYPE_CONTACTS, completionHandler: &*handler]
    };
    receiver.recv_timeout(wait).ok()
}

fn thumbnail_keys() -> Option<*mut AnyObject> {
    let key = CString::new(THUMBNAIL_KEY).ok()?;
    let text: *mut AnyObject =
        unsafe { msg_send![class!(NSString), stringWithUTF8String: key.as_ptr()] };
    if text.is_null() {
        return None;
    }
    let keys: *mut AnyObject = unsafe { msg_send![class!(NSArray), arrayWithObject: text] };
    (!keys.is_null()).then_some(keys)
}

fn bytes_of(data: *mut AnyObject) -> Option<Vec<u8>> {
    if data.is_null() {
        return None;
    }
    let length: usize = unsafe { msg_send![data, length] };
    if length == 0 || length > MAX_THUMBNAIL_BYTES {
        return None;
    }
    let start: *const c_void = unsafe { msg_send![data, bytes] };
    if start.is_null() {
        return None;
    }
    Some(unsafe { std::slice::from_raw_parts(start.cast::<u8>(), length) }.to_vec())
}

pub(crate) fn thumbnail_matching(predicate: *mut AnyObject) -> Option<Vec<u8>> {
    autoreleasepool(|_| {
        let store = new_store()?;
        let keys = thumbnail_keys()?;
        let no_error: *mut *mut AnyObject = std::ptr::null_mut();
        let found: *mut AnyObject = unsafe {
            msg_send![&*store, unifiedContactsMatchingPredicate: predicate, keysToFetch: keys, error: no_error]
        };
        if found.is_null() {
            return None;
        }
        let count: usize = unsafe { msg_send![found, count] };
        (0..count).find_map(|index| {
            let contact: *mut AnyObject = unsafe { msg_send![found, objectAtIndex: index] };
            if contact.is_null() {
                return None;
            }
            let is_available: bool = unsafe { msg_send![contact, imageDataAvailable] };
            if !is_available {
                return None;
            }
            bytes_of(unsafe { msg_send![contact, thumbnailImageData] })
        })
    })
}
