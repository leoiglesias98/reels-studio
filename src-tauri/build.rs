fn main() {
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&[
            "probe_status",
            "begin_import",
            "import_next",
            "analyze_video",
            "remove_video",
            "thumbnail_video",
            "import_artwork",
            "storage_command",
            "export_command",
        ]),
    ))
    .expect("Não foi possível gerar recursos Tauri");
}
