using System;
using System.IO;
using System.Diagnostics;
using System.Drawing;
using System.Windows.Forms;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Reflection;
using Microsoft.Win32;

[assembly: AssemblyTitle("LedgerX Desktop Setup")]
[assembly: AssemblyDescription("LedgerX Desktop Offline Edition Setup Wizard")]
[assembly: AssemblyConfiguration("")]
[assembly: AssemblyCompany("AccountsPro Software")]
[assembly: AssemblyProduct("LedgerX Desktop")]
[assembly: AssemblyCopyright("Copyright © 2026 AccountsPro")]
[assembly: AssemblyTrademark("LedgerX")]
[assembly: AssemblyCulture("")]
[assembly: AssemblyVersion("2.6.15.0")]
[assembly: AssemblyFileVersion("2.6.15.0")]
[assembly: ComVisible(false)]

namespace LedgerXSetup
{
    public class Program
    {
        [STAThread]
        public static void Main(string[] args)
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            bool isUninstall = false;
            try
            {
                string exeName = Path.GetFileName(Assembly.GetExecutingAssembly().Location).ToLower();
                if (exeName.Contains("uninstall") || (args != null && args.Length > 0 && args[0].ToLower().Contains("uninstall")))
                {
                    isUninstall = true;
                }
            }
            catch { }

            if (isUninstall)
            {
                Application.Run(new UninstallForm());
            }
            else
            {
                Application.Run(new SetupForm());
            }
        }
    }

    public class SetupForm : Form
    {
        [DllImport("shell32.dll")]
        public static extern void SHChangeNotify(int wEventId, int uFlags, IntPtr dwItem1, IntPtr dwItem2);

        private ProgressBar progressBar;
        private Label lblStatus;
        private Label lblTitle;
        private Label lblSub;
        private Button btnAction;
        private CheckBox chkLaunch;
        private System.Windows.Forms.Timer timer;
        private int step = 0;
        private string appDir;
        private string exePath;
        private string iconPath;
        private string uninstallerPath;

        public SetupForm()
        {
            this.Text = "LedgerX Desktop (Offline Edition) - Setup Wizard";
            this.Size = new Size(540, 390);
            this.StartPosition = FormStartPosition.CenterScreen;
            this.FormBorderStyle = FormBorderStyle.FixedDialog;
            this.MaximizeBox = false;
            this.MinimizeBox = false;
            this.BackColor = Color.FromArgb(248, 250, 252);

            try
            {
                this.Icon = Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location);
            }
            catch { }

            string localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            appDir = Path.Combine(localApp, "LedgerX");
            exePath = Path.Combine(appDir, "LedgerX.exe");
            iconPath = Path.Combine(appDir, "app.ico");
            uninstallerPath = Path.Combine(appDir, "Uninstall.exe");

            // Top Header Panel
            Panel pnlHeader = new Panel();
            pnlHeader.Dock = DockStyle.Top;
            pnlHeader.Height = 90;
            pnlHeader.BackColor = Color.FromArgb(15, 23, 42); // Modern dark slate

            try
            {
                PictureBox picLogo = new PictureBox();
                picLogo.Location = new Point(20, 18);
                picLogo.Size = new Size(54, 54);
                picLogo.SizeMode = PictureBoxSizeMode.Zoom;
                if (this.Icon != null) picLogo.Image = this.Icon.ToBitmap();
                pnlHeader.Controls.Add(picLogo);
            }
            catch { }

            lblTitle = new Label();
            lblTitle.Text = "LedgerX Desktop (Offline Edition)";
            lblTitle.Font = new Font("Segoe UI", 13.5f, FontStyle.Bold);
            lblTitle.ForeColor = Color.White;
            lblTitle.Location = new Point(86, 20);
            lblTitle.AutoSize = true;
            pnlHeader.Controls.Add(lblTitle);

            lblSub = new Label();
            lblSub.Text = "Standalone Windows Accounting System with Cloud Auto-Sync";
            lblSub.Font = new Font("Segoe UI", 9.2f, FontStyle.Regular);
            lblSub.ForeColor = Color.FromArgb(186, 230, 253);
            lblSub.Location = new Point(88, 50);
            lblSub.AutoSize = true;
            pnlHeader.Controls.Add(lblSub);

            this.Controls.Add(pnlHeader);

            // Body Status Label
            lblStatus = new Label();
            lblStatus.Text = "Preparing installation...";
            lblStatus.Font = new Font("Segoe UI", 10f, FontStyle.Regular);
            lblStatus.ForeColor = Color.FromArgb(51, 65, 85);
            lblStatus.Location = new Point(28, 120);
            lblStatus.Size = new Size(470, 30);
            this.Controls.Add(lblStatus);

            // Progress Bar
            progressBar = new ProgressBar();
            progressBar.Location = new Point(28, 160);
            progressBar.Size = new Size(470, 26);
            progressBar.Style = ProgressBarStyle.Continuous;
            progressBar.Value = 0;
            this.Controls.Add(progressBar);

            // Checkbox to Launch
            chkLaunch = new CheckBox();
            chkLaunch.Text = "Launch LedgerX Desktop now";
            chkLaunch.Font = new Font("Segoe UI", 9.5f, FontStyle.Bold);
            chkLaunch.ForeColor = Color.FromArgb(30, 41, 59);
            chkLaunch.Location = new Point(28, 215);
            chkLaunch.Size = new Size(320, 25);
            chkLaunch.Checked = true;
            chkLaunch.Visible = false;
            this.Controls.Add(chkLaunch);

            // Action Button (Close / Finish)
            btnAction = new Button();
            btnAction.Text = "Installing...";
            btnAction.Font = new Font("Segoe UI", 9.5f, FontStyle.Bold);
            btnAction.Size = new Size(120, 36);
            btnAction.Location = new Point(378, 280);
            btnAction.BackColor = Color.FromArgb(2, 132, 199);
            btnAction.ForeColor = Color.White;
            btnAction.FlatStyle = FlatStyle.Flat;
            btnAction.FlatAppearance.BorderSize = 0;
            btnAction.Enabled = false;
            btnAction.Click += new EventHandler(BtnAction_Click);
            this.Controls.Add(btnAction);

            // Installation steps timer
            timer = new System.Windows.Forms.Timer();
            timer.Interval = 400;
            timer.Tick += new EventHandler(Timer_Tick);
            timer.Start();
        }

        private void Timer_Tick(object sender, EventArgs e)
        {
            step++;
            switch (step)
            {
                case 1:
                    lblStatus.Text = "Checking system environment (Windows 64-bit)...";
                    progressBar.Value = 25;
                    break;
                case 2:
                    lblStatus.Text = "Extracting LedgerX Desktop application, icon, and uninstaller...";
                    progressBar.Value = 50;
                    InstallAppFiles();
                    break;
                case 3:
                    lblStatus.Text = "Creating Desktop and Start Menu shortcuts...";
                    progressBar.Value = 80;
                    CreateShortcuts();
                    break;
                case 4:
                    lblStatus.Text = "Registering Windows Add/Remove Programs entry...";
                    progressBar.Value = 95;
                    RegisterWindowsUninstall();
                    break;
                case 5:
                    timer.Stop();
                    progressBar.Value = 100;
                    lblStatus.Text = "LedgerX Desktop installed successfully!";
                    lblStatus.ForeColor = Color.FromArgb(22, 163, 74);
                    chkLaunch.Visible = true;
                    btnAction.Text = "Finish";
                    btnAction.Enabled = true;
                    btnAction.BackColor = Color.FromArgb(22, 163, 74);
                    break;
            }
        }

        private static void ExtractResource(string resourceName, string outputPath)
        {
            Assembly asm = Assembly.GetExecutingAssembly();
            using (Stream stream = asm.GetManifestResourceStream(resourceName))
            {
                if (stream == null)
                {
                    // Fallback search in available manifest resource names
                    foreach (string name in asm.GetManifestResourceNames())
                    {
                        if (name.EndsWith(resourceName, StringComparison.OrdinalIgnoreCase))
                        {
                            using (Stream fallbackStream = asm.GetManifestResourceStream(name))
                            {
                                WriteStreamToFile(fallbackStream, outputPath);
                                return;
                            }
                        }
                    }
                    throw new InvalidOperationException("Embedded resource not found: " + resourceName);
                }
                WriteStreamToFile(stream, outputPath);
            }
        }

        private static void WriteStreamToFile(Stream src, string dstPath)
        {
            using (FileStream fs = new FileStream(dstPath, FileMode.Create, FileAccess.Write))
            {
                byte[] buffer = new byte[81920];
                int bytesRead;
                while ((bytesRead = src.Read(buffer, 0, buffer.Length)) > 0)
                {
                    fs.Write(buffer, 0, bytesRead);
                }
            }
        }

        private string DetectEmbeddedServerUrl()
        {
            try
            {
                string myExe = Assembly.GetExecutingAssembly().Location;
                if (File.Exists(myExe))
                {
                    using (var fs = new FileStream(myExe, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
                    {
                        long len = fs.Length;
                        long readLen = Math.Min(8192, len);
                        fs.Seek(len - readLen, SeekOrigin.Begin);
                        byte[] buf = new byte[readLen];
                        fs.Read(buf, 0, (int)readLen);
                        string text = System.Text.Encoding.UTF8.GetString(buf);
                        int idx = text.LastIndexOf("---LX_CONFIG_BEGIN---");
                        if (idx >= 0)
                        {
                            string sub = text.Substring(idx);
                            int sIdx = sub.IndexOf("SERVER_URL=");
                            int eIdx = sub.IndexOf("---LX_CONFIG_END---");
                            if (sIdx >= 0 && eIdx > sIdx)
                            {
                                string url = sub.Substring(sIdx + 11, eIdx - (sIdx + 11)).Trim();
                                if (url.StartsWith("http")) return url;
                            }
                        }
                    }
                }
            }
            catch { }
            return null;
        }

        private void InstallAppFiles()
        {
            try
            {
                if (!Directory.Exists(appDir)) Directory.CreateDirectory(appDir);

                // Extract launcher from embedded assembly resource
                ExtractResource("LedgerXLauncher.exe", exePath);

                // Extract icon from embedded assembly resource
                ExtractResource("app.ico", iconPath);

                // Save uninstaller copy
                try
                {
                    string myLocation = Assembly.GetExecutingAssembly().Location;
                    if (File.Exists(myLocation))
                    {
                        File.Copy(myLocation, uninstallerPath, true);
                    }
                }
                catch { }

                // Configure server target URL
                string conf = Path.Combine(appDir, "config.json");
                string detectedUrl = DetectEmbeddedServerUrl();

                if (!string.IsNullOrEmpty(detectedUrl))
                {
                    File.WriteAllText(conf, detectedUrl);
                }
                else
                {
                    string setupDir = Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location);
                    string localConfigFile = Path.Combine(setupDir, "config.json");
                    string localUrlFile = Path.Combine(setupDir, "server_url.txt");

                    if (File.Exists(localConfigFile))
                    {
                        try { File.Copy(localConfigFile, conf, true); } catch { }
                    }
                    else if (File.Exists(localUrlFile))
                    {
                        try { File.WriteAllText(conf, File.ReadAllText(localUrlFile).Trim()); } catch { }
                    }
                    else if (!File.Exists(conf))
                    {
                        File.WriteAllText(conf, "https://www.ledgerxerp.com");
                    }
                }

                // Configure Windows Firewall rules for LAN Multi-User
                ConfigureFirewallRules();
            }
            catch (Exception ex)
            {
                lblStatus.Text = "Setup Notice: " + ex.Message;
            }
        }

        private void ConfigureFirewallRules()
        {
            try
            {
                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = "netsh";
                psi.Arguments = "advfirewall firewall add rule name=\"LedgerX Accounting Host (TCP)\" dir=in action=allow protocol=TCP localport=45454 profile=any";
                psi.CreateNoWindow = true;
                psi.UseShellExecute = false;
                Process.Start(psi);

                ProcessStartInfo psi2 = new ProcessStartInfo();
                psi2.FileName = "netsh";
                psi2.Arguments = "advfirewall firewall add rule name=\"LedgerX Discovery Beacon (UDP)\" dir=in action=allow protocol=UDP localport=45455 profile=any";
                psi2.CreateNoWindow = true;
                psi2.UseShellExecute = false;
                Process.Start(psi2);
            }
            catch { }
        }

        private void RegisterWindowsUninstall()
        {
            try
            {
                using (RegistryKey key = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\LedgerX"))
                {
                    if (key != null)
                    {
                        key.SetValue("DisplayName", "LedgerX Desktop (Offline Edition)");
                        key.SetValue("DisplayIcon", iconPath);
                        key.SetValue("DisplayVersion", "2.5.0");
                        key.SetValue("Publisher", "AccountsPro / LedgerX");
                        key.SetValue("InstallLocation", appDir);
                        key.SetValue("UninstallString", "\"" + uninstallerPath + "\" /uninstall");
                        key.SetValue("NoModify", 1, RegistryValueKind.DWord);
                        key.SetValue("NoRepair", 1, RegistryValueKind.DWord);
                    }
                }

                // Register Windows Startup so Host Service is always active in background
                try
                {
                    using (RegistryKey runKey = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Run"))
                    {
                        if (runKey != null)
                        {
                            runKey.SetValue("LedgerXHost", "\"" + exePath + "\" --background");
                            runKey.SetValue("LedgerXHostService", "\"" + exePath + "\" --service");
                        }
                    }

                    // Also place auto-start script in Startup folder for bulletproof persistence
                    string startupFolder = Environment.GetFolderPath(Environment.SpecialFolder.Startup);
                    if (!string.IsNullOrEmpty(startupFolder) && Directory.Exists(startupFolder))
                    {
                        string vbs = string.Format("Set WshShell = CreateObject(\"WScript.Shell\")\r\nWshShell.Run \"\"\"{0}\"\" --service\", 0, False\r\n", exePath);
                        File.WriteAllText(Path.Combine(startupFolder, "LedgerXHostService.vbs"), vbs);
                    }
                }
                catch { }
            }
            catch { }
        }

        private void CreateShortcuts()
        {
            try
            {
                var desktopDirs = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

                try {
                    string d1 = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
                    if (!string.IsNullOrEmpty(d1) && Directory.Exists(d1)) desktopDirs.Add(d1);
                } catch { }

                try {
                    string d2 = Environment.GetFolderPath(Environment.SpecialFolder.Desktop);
                    if (!string.IsNullOrEmpty(d2) && Directory.Exists(d2)) desktopDirs.Add(d2);
                } catch { }

                try {
                    string userProfile = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
                    string d3 = Path.Combine(userProfile, "Desktop");
                    if (Directory.Exists(d3)) desktopDirs.Add(d3);
                    string d4 = Path.Combine(userProfile, "OneDrive", "Desktop");
                    if (Directory.Exists(d4)) desktopDirs.Add(d4);
                } catch { }

                foreach (string dir in desktopDirs)
                {
                    try {
                        string shortcutPath = Path.Combine(dir, "LedgerX Desktop.lnk");
                        if (File.Exists(shortcutPath)) {
                            try { File.Delete(shortcutPath); } catch { }
                        }
                        CreateSingleShortcut(shortcutPath, exePath, iconPath, appDir, "LedgerX Desktop (Offline Edition)");
                    } catch { }
                }

                try
                {
                    string programs = Environment.GetFolderPath(Environment.SpecialFolder.Programs);
                    if (Directory.Exists(programs))
                    {
                        string startMenuPath = Path.Combine(programs, "LedgerX Desktop.lnk");
                        if (File.Exists(startMenuPath)) {
                            try { File.Delete(startMenuPath); } catch { }
                        }
                        CreateSingleShortcut(startMenuPath, exePath, iconPath, appDir, "LedgerX Desktop (Offline Edition)");

                        string startMenuUninstall = Path.Combine(programs, "Uninstall LedgerX.lnk");
                        if (File.Exists(startMenuUninstall)) {
                            try { File.Delete(startMenuUninstall); } catch { }
                        }
                        CreateSingleShortcut(startMenuUninstall, uninstallerPath, iconPath, appDir, "Uninstall LedgerX Desktop");
                    }
                }
                catch { }

                try {
                    SHChangeNotify(0x08000000, 0x0000, IntPtr.Zero, IntPtr.Zero);
                } catch { }
            }
            catch { }
        }

        private void CreateSingleShortcut(string lnkPath, string target, string iconFile, string workingDir, string description)
        {
            string chosenIcon = File.Exists(iconFile) ? iconFile : (target + ",0");
            try
            {
                Type shellType = Type.GetTypeFromProgID("WScript.Shell");
                if (shellType != null)
                {
                    object shell = Activator.CreateInstance(shellType);
                    object shortcut = shellType.InvokeMember(
                        "CreateShortcut",
                        BindingFlags.InvokeMethod,
                        null,
                        shell,
                        new object[] { lnkPath }
                    );

                    if (shortcut != null)
                    {
                        Type scType = shortcut.GetType();
                        scType.InvokeMember("TargetPath", BindingFlags.SetProperty, null, shortcut, new object[] { target });
                        scType.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, shortcut, new object[] { workingDir });
                        scType.InvokeMember("Description", BindingFlags.SetProperty, null, shortcut, new object[] { description });
                        scType.InvokeMember("IconLocation", BindingFlags.SetProperty, null, shortcut, new object[] { chosenIcon });
                        scType.InvokeMember("Save", BindingFlags.InvokeMethod, null, shortcut, null);
                    }
                }
            }
            catch { }
        }

        private void BtnAction_Click(object sender, EventArgs e)
        {
            if (chkLaunch.Checked && File.Exists(exePath))
            {
                try
                {
                    Process.Start(new ProcessStartInfo(exePath) { WorkingDirectory = appDir, UseShellExecute = true });
                }
                catch { }
            }
            this.Close();
        }
    }

    public class UninstallForm : Form
    {
        [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Auto)]
        private static extern bool MoveFileEx(string lpExistingFileName, string lpNewFileName, int dwFlags);
        private const int MOVEFILE_DELAY_UNTIL_REBOOT = 0x00000004;

        private ProgressBar progressBar;
        private Label lblStatus;
        private CheckBox chkDeleteData;
        private Button btnUninstall;
        private Button btnCancel;
        private string appDir;

        public UninstallForm()
        {
            this.Text = "LedgerX Desktop - Uninstall Wizard";
            this.Size = new Size(540, 360);
            this.StartPosition = FormStartPosition.CenterScreen;
            this.FormBorderStyle = FormBorderStyle.FixedDialog;
            this.MaximizeBox = false;
            this.MinimizeBox = false;
            this.BackColor = Color.FromArgb(248, 250, 252);

            string localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            appDir = Path.Combine(localApp, "LedgerX");

            Panel pnlHeader = new Panel();
            pnlHeader.Dock = DockStyle.Top;
            pnlHeader.Height = 85;
            pnlHeader.BackColor = Color.FromArgb(15, 23, 42);

            Label lblTitle = new Label();
            lblTitle.Text = "Uninstall LedgerX Desktop";
            lblTitle.Font = new Font("Segoe UI", 13f, FontStyle.Bold);
            lblTitle.ForeColor = Color.White;
            lblTitle.Location = new Point(24, 18);
            lblTitle.AutoSize = true;
            pnlHeader.Controls.Add(lblTitle);

            Label lblSub = new Label();
            lblSub.Text = "Are you sure you want to completely remove LedgerX Desktop from your computer?";
            lblSub.Font = new Font("Segoe UI", 9f, FontStyle.Regular);
            lblSub.ForeColor = Color.FromArgb(226, 232, 240);
            lblSub.Location = new Point(25, 48);
            lblSub.AutoSize = true;
            pnlHeader.Controls.Add(lblSub);

            this.Controls.Add(pnlHeader);

            lblStatus = new Label();
            lblStatus.Text = "Click 'Uninstall' to remove shortcuts, launcher, and registry entries.";
            lblStatus.Font = new Font("Segoe UI", 9.5f, FontStyle.Regular);
            lblStatus.ForeColor = Color.FromArgb(71, 85, 105);
            lblStatus.Location = new Point(28, 110);
            lblStatus.Size = new Size(470, 30);
            this.Controls.Add(lblStatus);

            progressBar = new ProgressBar();
            progressBar.Location = new Point(28, 150);
            progressBar.Size = new Size(470, 24);
            progressBar.Style = ProgressBarStyle.Continuous;
            progressBar.Value = 0;
            this.Controls.Add(progressBar);

            chkDeleteData = new CheckBox();
            chkDeleteData.Text = "Also delete local company data & offline databases (Warning: irreversible)";
            chkDeleteData.Font = new Font("Segoe UI", 9f, FontStyle.Bold);
            chkDeleteData.ForeColor = Color.FromArgb(185, 28, 28);
            chkDeleteData.Location = new Point(28, 195);
            chkDeleteData.Size = new Size(480, 24);
            chkDeleteData.Checked = false;
            this.Controls.Add(chkDeleteData);

            btnUninstall = new Button();
            btnUninstall.Text = "Uninstall";
            btnUninstall.Font = new Font("Segoe UI", 9.5f, FontStyle.Bold);
            btnUninstall.Size = new Size(110, 36);
            btnUninstall.Location = new Point(270, 255);
            btnUninstall.BackColor = Color.FromArgb(220, 38, 38);
            btnUninstall.ForeColor = Color.White;
            btnUninstall.FlatStyle = FlatStyle.Flat;
            btnUninstall.FlatAppearance.BorderSize = 0;
            btnUninstall.Click += new EventHandler(BtnUninstall_Click);
            this.Controls.Add(btnUninstall);

            btnCancel = new Button();
            btnCancel.Text = "Cancel";
            btnCancel.Font = new Font("Segoe UI", 9.5f, FontStyle.Regular);
            btnCancel.Size = new Size(100, 36);
            btnCancel.Location = new Point(390, 255);
            btnCancel.BackColor = Color.FromArgb(226, 232, 240);
            btnCancel.ForeColor = Color.FromArgb(30, 41, 59);
            btnCancel.FlatStyle = FlatStyle.Flat;
            btnCancel.FlatAppearance.BorderSize = 0;
            btnCancel.Click += (s, e) => this.Close();
            this.Controls.Add(btnCancel);
        }

        private void BtnUninstall_Click(object sender, EventArgs e)
        {
            btnUninstall.Enabled = false;
            btnCancel.Enabled = false;
            lblStatus.Text = "Removing Desktop and Start Menu shortcuts...";
            progressBar.Value = 30;

            // Remove Desktop shortcuts
            try
            {
                var desktopDirs = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                try { string d1 = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory); if (!string.IsNullOrEmpty(d1) && Directory.Exists(d1)) desktopDirs.Add(d1); } catch { }
                try { string d2 = Environment.GetFolderPath(Environment.SpecialFolder.Desktop); if (!string.IsNullOrEmpty(d2) && Directory.Exists(d2)) desktopDirs.Add(d2); } catch { }
                try { string d3 = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Desktop"); if (Directory.Exists(d3)) desktopDirs.Add(d3); } catch { }
                try { string d4 = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "OneDrive", "Desktop"); if (Directory.Exists(d4)) desktopDirs.Add(d4); } catch { }

                foreach (string dir in desktopDirs)
                {
                    try {
                        string shortcut = Path.Combine(dir, "LedgerX Desktop.lnk");
                        if (File.Exists(shortcut)) File.Delete(shortcut);
                    } catch { }
                }

                string programs = Environment.GetFolderPath(Environment.SpecialFolder.Programs);
                if (Directory.Exists(programs))
                {
                    string p1 = Path.Combine(programs, "LedgerX Desktop.lnk");
                    if (File.Exists(p1)) { try { File.Delete(p1); } catch { } }
                    string p2 = Path.Combine(programs, "Uninstall LedgerX.lnk");
                    if (File.Exists(p2)) { try { File.Delete(p2); } catch { } }
                }
            }
            catch { }

            // Remove Registry
            progressBar.Value = 60;
            lblStatus.Text = "Removing Registry keys...";
            try
            {
                Registry.CurrentUser.DeleteSubKeyTree(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\LedgerX", false);
                using (RegistryKey runKey = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Run", true))
                {
                    if (runKey != null)
                    {
                        runKey.DeleteValue("LedgerXHost", false);
                        runKey.DeleteValue("LedgerXHostService", false);
                    }
                }
                string startupFolder = Environment.GetFolderPath(Environment.SpecialFolder.Startup);
                if (!string.IsNullOrEmpty(startupFolder))
                {
                    string vbsFile = Path.Combine(startupFolder, "LedgerXHostService.vbs");
                    if (File.Exists(vbsFile)) File.Delete(vbsFile);
                }
            }
            catch { }

            // Clean files
            progressBar.Value = 90;
            lblStatus.Text = "Cleaning application files...";
            try
            {
                string exe = Path.Combine(appDir, "LedgerX.exe");
                if (File.Exists(exe)) { try { File.Delete(exe); } catch { } }
                string ico = Path.Combine(appDir, "app.ico");
                if (File.Exists(ico)) { try { File.Delete(ico); } catch { } }
                string cfg = Path.Combine(appDir, "config.json");
                if (File.Exists(cfg)) { try { File.Delete(cfg); } catch { } }
                string profile = Path.Combine(appDir, "Profile");
                if (Directory.Exists(profile)) { try { Directory.Delete(profile, true); } catch { } }

                if (chkDeleteData.Checked)
                {
                    string data = Path.Combine(appDir, "data");
                    if (Directory.Exists(data)) { try { Directory.Delete(data, true); } catch { } }
                }
            }
            catch { }

            try
            {
                SetupForm.SHChangeNotify(0x08000000, 0x0000, IntPtr.Zero, IntPtr.Zero);
            }
            catch { }

            // Schedule self cleanup cleanly via standard Win32 MoveFileEx API
            try
            {
                string myExe = Assembly.GetExecutingAssembly().Location;
                MoveFileEx(myExe, null, MOVEFILE_DELAY_UNTIL_REBOOT);
            }
            catch { }

            progressBar.Value = 100;
            MessageBox.Show("LedgerX Desktop has been successfully uninstalled.", "Uninstalled", MessageBoxButtons.OK, MessageBoxIcon.Information);
            this.Close();
        }
    }
}
