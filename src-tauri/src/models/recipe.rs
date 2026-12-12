use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecipeDetect {
    pub commands: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WindowsInstall {
    pub method: String,
    pub package: Option<String>,
    pub url: Option<String>,
    pub sha256: Option<String>,
    pub requires_admin: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LinuxInstall {
    pub apt: Option<String>,
    pub dnf: Option<String>,
    pub pacman: Option<String>,
    pub script: Option<String>,
    pub requires_admin: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecipeInstall {
    pub windows: Option<WindowsInstall>,
    pub linux: Option<LinuxInstall>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecipePostInstall {
    pub add_to_path: Vec<String>,
    pub verify_command: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OptionalPackage {
    pub id: String,
    pub name: String,
    pub description: String,
    pub default_selected: bool,
    pub install_command: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Recipe {
    pub id: String,
    pub name: String,
    pub description: String,
    pub category: Option<String>,
    pub detect: RecipeDetect,
    pub prerequisites: Vec<String>,
    pub install: RecipeInstall,
    pub post_install: RecipePostInstall,
    #[serde(default)]
    pub optional_packages: Vec<OptionalPackage>,
    #[serde(default)]
    pub upgrade_command: Option<String>,
    #[serde(default)]
    pub uninstall_command: Option<String>,
    #[serde(default)]
    pub available_versions: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecipeSummary {
    pub id: String,
    pub name: String,
    pub description: String,
    pub category: Option<String>,
    pub prerequisites: Vec<String>,
    pub installed: bool,
    pub installed_version: Option<String>,
    #[serde(default)]
    pub optional_packages: Vec<OptionalPackage>,
    #[serde(default)]
    pub latest_version: Option<String>,
    #[serde(default)]
    pub update_available: bool,
    #[serde(default)]
    pub has_upgrade_command: bool,
    #[serde(default)]
    pub has_uninstall_command: bool,
    #[serde(default)]
    pub available_versions: Vec<String>,
}
