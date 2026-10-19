//! Child lifetime containment: parent crash must not leave a publishing worker.
use tokio::process::{Child, Command};
pub fn configure(cmd: &mut Command) -> Result<(), String> {
    #[cfg(windows)]
    cmd.creation_flags(0x08000000);
    #[cfg(target_os = "linux")]
    unsafe {
        let parent = libc::getpid();
        cmd.pre_exec(move || {
            if libc::prctl(libc::PR_SET_PDEATHSIG, libc::SIGKILL) != 0 {
                return Err(std::io::Error::last_os_error());
            }
            if libc::getppid() != parent {
                libc::raise(libc::SIGKILL);
            }
            Ok(())
        });
    }
    let _ = cmd;
    Ok(())
}
#[cfg(windows)]
pub fn contain(child: &Child) -> Result<std::os::windows::io::OwnedHandle, String> {
    use std::os::windows::io::FromRawHandle;
    use windows_sys::Win32::{Foundation::*, System::JobObjects::*};
    unsafe {
        let job = CreateJobObjectW(std::ptr::null(), std::ptr::null());
        if job.is_null() {
            return Err("Não foi possível proteger o processo FFmpeg.".into());
        }
        let owned = std::os::windows::io::OwnedHandle::from_raw_handle(job);
        let mut limits: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = std::mem::zeroed();
        limits.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
        if SetInformationJobObject(
            job,
            JobObjectExtendedLimitInformation,
            &limits as *const _ as *const _,
            std::mem::size_of_val(&limits) as u32,
        ) == 0
            || AssignProcessToJobObject(
                job,
                child.raw_handle().ok_or("Processo indisponível.")? as HANDLE,
            ) == 0
        {
            return Err(
                "Não foi possível conter FFmpeg; renderização interrompida por segurança.".into(),
            );
        }
        Ok(owned)
    }
}
#[cfg(not(windows))]
pub fn contain(_: &Child) -> Result<(), String> {
    Ok(())
}
