use std::ffi::{c_void, CStr};
use std::ptr::{null, null_mut};
use std::sync::OnceLock;

use core_foundation_sys::base::{CFRelease, CFTypeRef};
use core_foundation_sys::data::{CFDataGetBytePtr, CFDataGetLength, CFDataRef};
use core_foundation_sys::dictionary::CFDictionaryRef;
use core_foundation_sys::error::{CFErrorGetCode, CFErrorRef};
use core_foundation_sys::number::kCFBooleanFalse;
use core_foundation_sys::string::CFStringRef;
use objc2::rc::Retained;
use objc2::runtime::{AnyClass, AnyObject, Bool};
use objc2::{class, msg_send};

pub(crate) const PUBLIC_POINT_BYTES: usize = 65;

const USER_PRESENCE: usize = 1 << 0;
const PRIVATE_KEY_USAGE: usize = 1 << 30;
const KEY_BITS: i32 = 256;
const OWNER_AUTHENTICATION: isize = 2;
const TOKEN_BLOB: &CStr = c"toid";
const CONTEXT_CLASS: &CStr = c"LAContext";
const NO_OBJECT: i64 = i64::MIN;
const CANCEL_CODES: [i64; 4] = [-2, -4, -9, -128];

type SecKeyRef = *mut c_void;

#[link(name = "LocalAuthentication", kind = "framework")]
extern "C" {}

#[link(name = "Security", kind = "framework")]
extern "C" {
    static kSecAttrKeyType: CFStringRef;
    static kSecAttrKeyTypeECSECPrimeRandom: CFStringRef;
    static kSecAttrKeySizeInBits: CFStringRef;
    static kSecAttrKeyClass: CFStringRef;
    static kSecAttrKeyClassPrivate: CFStringRef;
    static kSecAttrTokenID: CFStringRef;
    static kSecAttrTokenIDSecureEnclave: CFStringRef;
    static kSecAttrIsPermanent: CFStringRef;
    static kSecAttrAccessControl: CFStringRef;
    static kSecAttrAccessibleWhenUnlockedThisDeviceOnly: CFStringRef;
    static kSecPrivateKeyAttrs: CFStringRef;
    static kSecUseAuthenticationContext: CFStringRef;
    static kSecKeyAlgorithmECDSASignatureMessageX962SHA256: CFStringRef;

    fn SecAccessControlCreateWithFlags(
        allocator: *const c_void,
        protection: CFTypeRef,
        flags: usize,
        error: *mut CFErrorRef,
    ) -> *mut c_void;
    fn SecKeyCreateRandomKey(parameters: CFDictionaryRef, error: *mut CFErrorRef) -> SecKeyRef;
    fn SecKeyCopyAttributes(key: SecKeyRef) -> CFDictionaryRef;
    fn SecKeyCreateWithData(
        data: CFDataRef,
        attributes: CFDictionaryRef,
        error: *mut CFErrorRef,
    ) -> SecKeyRef;
    fn SecKeyCopyPublicKey(key: SecKeyRef) -> SecKeyRef;
    fn SecKeyCopyExternalRepresentation(key: SecKeyRef, error: *mut CFErrorRef) -> CFDataRef;
    fn SecKeyCreateSignature(
        key: SecKeyRef,
        algorithm: CFStringRef,
        data: CFDataRef,
        error: *mut CFErrorRef,
    ) -> CFDataRef;
}

struct Owned(*const c_void);

impl Owned {
    fn of(pointer: *const c_void, error: CFErrorRef) -> Result<Self, i64> {
        if pointer.is_null() {
            return Err(code_of(error));
        }
        Ok(Self(pointer))
    }
}

impl Drop for Owned {
    fn drop(&mut self) {
        unsafe { CFRelease(self.0) };
    }
}

fn code_of(error: CFErrorRef) -> i64 {
    if error.is_null() {
        return NO_OBJECT;
    }
    let code = unsafe { CFErrorGetCode(error) } as i64;
    unsafe { CFRelease(error.cast()) };
    code
}

pub(crate) fn is_cancel(code: i64) -> bool {
    CANCEL_CODES.contains(&code)
}

struct Attributes(Retained<AnyObject>);

impl Attributes {
    fn new() -> Result<Self, i64> {
        let made: Option<Retained<AnyObject>> =
            unsafe { msg_send![class!(NSMutableDictionary), new] };
        made.map(Self).ok_or(NO_OBJECT)
    }

    fn set(&self, key: *const c_void, value: *const c_void) {
        let key = key.cast::<AnyObject>();
        let value = value.cast::<AnyObject>();
        if key.is_null() || value.is_null() {
            return;
        }
        let _: () = unsafe { msg_send![&*self.0, setObject: value, forKey: key] };
    }

    fn reference(&self) -> CFDictionaryRef {
        Retained::as_ptr(&self.0).cast()
    }
}

fn data_of(bytes: &[u8]) -> Result<Retained<AnyObject>, i64> {
    let made: Option<Retained<AnyObject>> = unsafe {
        msg_send![class!(NSData), dataWithBytes: bytes.as_ptr().cast::<c_void>(), length: bytes.len()]
    };
    made.ok_or(NO_OBJECT)
}

fn text_of(text: &str) -> Result<Retained<AnyObject>, i64> {
    let text = std::ffi::CString::new(text).map_err(|_| NO_OBJECT)?;
    let made: Option<Retained<AnyObject>> =
        unsafe { msg_send![class!(NSString), stringWithUTF8String: text.as_ptr()] };
    made.ok_or(NO_OBJECT)
}

fn blob_key() -> Result<Retained<AnyObject>, i64> {
    let made: Option<Retained<AnyObject>> =
        unsafe { msg_send![class!(NSString), stringWithUTF8String: TOKEN_BLOB.as_ptr()] };
    made.ok_or(NO_OBJECT)
}

fn bytes_of(data: CFDataRef) -> Vec<u8> {
    let length = unsafe { CFDataGetLength(data) };
    let start = unsafe { CFDataGetBytePtr(data) };
    if start.is_null() || length <= 0 {
        return Vec::new();
    }
    unsafe { std::slice::from_raw_parts(start, length as usize) }.to_vec()
}

fn public_point_of(key: SecKeyRef) -> Result<[u8; PUBLIC_POINT_BYTES], i64> {
    let public = Owned::of(unsafe { SecKeyCopyPublicKey(key) }.cast_const(), null_mut())?;
    let mut error: CFErrorRef = null_mut();
    let outside = unsafe { SecKeyCopyExternalRepresentation(public.0.cast_mut(), &mut error) };
    let outside = Owned::of(outside.cast(), error)?;
    bytes_of(outside.0.cast()).try_into().map_err(|_| NO_OBJECT)
}

fn blob_of(key: SecKeyRef) -> Result<Vec<u8>, i64> {
    let attributes = Owned::of(unsafe { SecKeyCopyAttributes(key) }.cast(), null_mut())?;
    let name = blob_key()?;
    let blob: *mut AnyObject =
        unsafe { msg_send![attributes.0.cast::<AnyObject>(), objectForKey: &*name] };
    if blob.is_null() {
        return Err(NO_OBJECT);
    }
    let bytes = bytes_of(blob.cast_const().cast());
    if bytes.is_empty() {
        return Err(NO_OBJECT);
    }
    Ok(bytes)
}

fn make(flags: usize) -> Result<(Vec<u8>, [u8; PUBLIC_POINT_BYTES]), i64> {
    let mut error: CFErrorRef = null_mut();
    let access = unsafe {
        SecAccessControlCreateWithFlags(
            null(),
            kSecAttrAccessibleWhenUnlockedThisDeviceOnly.cast(),
            flags,
            &mut error,
        )
    };
    let access = Owned::of(access.cast_const(), error)?;
    let private = Attributes::new()?;
    let bits: Option<Retained<AnyObject>> =
        unsafe { msg_send![class!(NSNumber), numberWithInt: KEY_BITS] };
    let bits = bits.ok_or(NO_OBJECT)?;
    let attributes = Attributes::new()?;
    unsafe {
        private.set(kSecAttrIsPermanent.cast(), kCFBooleanFalse.cast());
        private.set(kSecAttrAccessControl.cast(), access.0);
        attributes.set(
            kSecAttrKeyType.cast(),
            kSecAttrKeyTypeECSECPrimeRandom.cast(),
        );
        attributes.set(kSecAttrKeySizeInBits.cast(), Retained::as_ptr(&bits).cast());
        attributes.set(kSecAttrTokenID.cast(), kSecAttrTokenIDSecureEnclave.cast());
        attributes.set(kSecPrivateKeyAttrs.cast(), private.reference().cast());
    }
    let mut error: CFErrorRef = null_mut();
    let key = unsafe { SecKeyCreateRandomKey(attributes.reference(), &mut error) };
    let key = Owned::of(key.cast_const(), error)?;
    Ok((
        blob_of(key.0.cast_mut())?,
        public_point_of(key.0.cast_mut())?,
    ))
}

pub(crate) fn make_touch_key() -> Result<(Vec<u8>, [u8; PUBLIC_POINT_BYTES]), i64> {
    make(PRIVATE_KEY_USAGE | USER_PRESENCE)
}

fn restore(blob: &[u8], context: Option<&AnyObject>) -> Result<Owned, i64> {
    let blob = data_of(blob)?;
    let name = blob_key()?;
    let empty = data_of(&[])?;
    let attributes = Attributes::new()?;
    unsafe {
        attributes.set(
            kSecAttrKeyType.cast(),
            kSecAttrKeyTypeECSECPrimeRandom.cast(),
        );
        attributes.set(kSecAttrKeyClass.cast(), kSecAttrKeyClassPrivate.cast());
        attributes.set(kSecAttrTokenID.cast(), kSecAttrTokenIDSecureEnclave.cast());
        attributes.set(
            Retained::as_ptr(&name).cast(),
            Retained::as_ptr(&blob).cast(),
        );
        if let Some(context) = context {
            attributes.set(
                kSecUseAuthenticationContext.cast(),
                std::ptr::from_ref(context).cast(),
            );
        }
    }
    let mut error: CFErrorRef = null_mut();
    let key = unsafe {
        SecKeyCreateWithData(
            Retained::as_ptr(&empty).cast(),
            attributes.reference(),
            &mut error,
        )
    };
    Owned::of(key.cast_const(), error)
}

struct Context(Retained<AnyObject>);

unsafe impl Send for Context {}

impl Context {
    fn new() -> Result<Self, i64> {
        let class = AnyClass::get(CONTEXT_CLASS).ok_or(NO_OBJECT)?;
        let made: Option<Retained<AnyObject>> = unsafe { msg_send![class, new] };
        made.map(Self).ok_or(NO_OBJECT)
    }

    fn with_reason(reason: &str) -> Result<Self, i64> {
        let context = Self::new()?;
        let reason = text_of(reason)?;
        let _: () = unsafe { msg_send![&*context.0, setLocalizedReason: &*reason] };
        Ok(context)
    }

    fn can_verify_the_owner(&self) -> bool {
        let can: Bool = unsafe {
            msg_send![
                &*self.0,
                canEvaluatePolicy: OWNER_AUTHENTICATION,
                error: null_mut::<*mut AnyObject>()
            ]
        };
        can.as_bool()
    }

    fn end(&self) {
        let _: () = unsafe { msg_send![&*self.0, invalidate] };
    }
}

pub(crate) type EndHook = Box<dyn FnOnce() + Send>;

pub(crate) struct Signing<'a> {
    pub(crate) blob: &'a [u8],
    pub(crate) message: &'a [u8],
    pub(crate) reason: &'a str,
    pub(crate) on_prompt: &'a dyn Fn(EndHook),
}

pub(crate) fn sign(signing: Signing<'_>) -> Result<Vec<u8>, i64> {
    let context = Context::with_reason(signing.reason)?;
    let key = restore(signing.blob, Some(&context.0))?;
    let message = data_of(signing.message)?;
    let prompt = Context(context.0.clone());
    (signing.on_prompt)(Box::new(move || prompt.end()));
    let mut error: CFErrorRef = null_mut();
    let signature = unsafe {
        SecKeyCreateSignature(
            key.0.cast_mut(),
            kSecKeyAlgorithmECDSASignatureMessageX962SHA256,
            Retained::as_ptr(&message).cast(),
            &mut error,
        )
    };
    let signature = Owned::of(signature.cast(), error)?;
    Ok(bytes_of(signature.0.cast()))
}

fn has_enclave() -> bool {
    static HAS: OnceLock<bool> = OnceLock::new();
    *HAS.get_or_init(|| make(PRIVATE_KEY_USAGE).is_ok())
}

pub(crate) fn can_verify_the_owner() -> bool {
    Context::new().is_ok_and(|context| context.can_verify_the_owner()) && has_enclave()
}

#[cfg(test)]
mod tests {
    use ring::signature::{UnparsedPublicKey, ECDSA_P256_SHA256_ASN1};

    use super::*;

    #[test]
    fn a_key_restored_from_its_blob_signs_for_the_public_point_it_was_made_with() {
        if !has_enclave() {
            return;
        }
        let (blob, public_point) = make(PRIVATE_KEY_USAGE).expect("the chip makes a key");
        assert_eq!(public_point[0], 0x04);
        let hooks = std::sync::atomic::AtomicUsize::new(0);
        let signature = sign(Signing {
            blob: &blob,
            message: b"signed by the chip",
            reason: "run a test",
            on_prompt: &|_hook| {
                hooks.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
            },
        })
        .expect("the restored key signs");
        assert_eq!(hooks.load(std::sync::atomic::Ordering::SeqCst), 1);
        let public = UnparsedPublicKey::new(&ECDSA_P256_SHA256_ASN1, public_point);
        assert!(public.verify(b"signed by the chip", &signature).is_ok());
        assert!(public.verify(b"signed by someone", &signature).is_err());
    }

    #[test]
    fn a_touch_key_is_made_and_restored_with_no_touch() {
        if !has_enclave() {
            return;
        }
        let (blob, public_point) = make_touch_key().expect("the chip makes a key");
        let key = restore(&blob, None).expect("the blob gives the key back");
        assert_eq!(public_point_of(key.0.cast_mut()), Ok(public_point));
        let (other, _) = make_touch_key().expect("the chip makes a second key");
        assert_ne!(blob, other);
    }

    #[test]
    fn a_blob_that_is_not_a_key_restores_nothing() {
        if !has_enclave() {
            return;
        }
        let refused = restore(b"not a key of this chip", None).and_then(|key| {
            let message = data_of(b"x")?;
            let mut error: CFErrorRef = null_mut();
            let signature = unsafe {
                SecKeyCreateSignature(
                    key.0.cast_mut(),
                    kSecKeyAlgorithmECDSASignatureMessageX962SHA256,
                    Retained::as_ptr(&message).cast(),
                    &mut error,
                )
            };
            Owned::of(signature.cast(), error)
        });
        assert!(refused.is_err());
    }

    #[test]
    fn only_a_cancel_code_is_a_cancel() {
        for code in CANCEL_CODES {
            assert!(is_cancel(code));
        }
        assert!(!is_cancel(0));
        assert!(!is_cancel(-25293));
        assert!(!is_cancel(NO_OBJECT));
    }
}
