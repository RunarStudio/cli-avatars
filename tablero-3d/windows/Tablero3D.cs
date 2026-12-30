// Lanzador de Windows: bandeja, una instancia, arranca node server.js sin consola.
// Compilar con windows\build.cmd (csc de .NET Framework). No empaqueta el tablero: git pull sigue valiendo.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: System.Reflection.AssemblyTitle("Tablero 3D")]
[assembly: System.Reflection.AssemblyProduct("Tablero 3D")]

static class Program
{
    internal const int Reintentos = 5;
    internal const int VentanaMs = 120000;
    internal const int EstableMs = 60000;
    const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
    const string RunName = "Tablero3D";
    const string MutexNameBase = "Local\\Tablero3D-";
    const string ShowEventBase = "Local\\Tablero3D-abrir-";

    [STAThread]
    static void Main(string[] args)
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        string dir = CarpetaTablero();
        bool instalar = Tiene(args, "--instalar");
        bool desinstalar = Tiene(args, "--desinstalar");
        bool silencioso = Tiene(args, "--silencioso");
        if (instalar) { Instalar(dir); return; }
        if (desinstalar) { Desinstalar(); return; }

        string marca = Marca(dir);
        bool creado;
        Mutex mutex = new Mutex(true, MutexNameBase + marca, out creado);
        EventWaitHandle aviso = new EventWaitHandle(false, EventResetMode.AutoReset, ShowEventBase + marca);
        if (!creado)
        {
            if (!silencioso) aviso.Set();
            return;
        }
        try { Application.Run(new Bandeja(dir, silencioso, aviso)); }
        finally { mutex.ReleaseMutex(); mutex.Close(); aviso.Close(); }
    }

    internal static string CarpetaTablero()
    {
        string dir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
        if (File.Exists(Path.Combine(dir, "server.js"))) return dir;
        string padre = Directory.GetParent(dir) != null ? Directory.GetParent(dir).FullName : dir;
        if (File.Exists(Path.Combine(padre, "server.js"))) return padre;
        return dir;
    }

    static bool Tiene(string[] args, string f)
    {
        for (int i = 0; i < args.Length; i++) if (string.Equals(args[i], f, StringComparison.OrdinalIgnoreCase)) return true;
        return false;
    }

    static string Marca(string dir)
    {
        uint h = 2166136261;
        string s = dir.ToLowerInvariant();
        for (int i = 0; i < s.Length; i++) { h ^= s[i]; h *= 16777619; }
        return h.ToString("x8");
    }

    internal static void Instalar(string dir)
    {
        string exe = Path.Combine(dir, "Tablero3D.exe");
        using (RegistryKey k = Registry.CurrentUser.CreateSubKey(RunKey))
            k.SetValue(RunName, "\"" + exe + "\" --silencioso");
        CrearAcceso(exe, dir);
    }

    internal static void Desinstalar()
    {
        using (RegistryKey k = Registry.CurrentUser.OpenSubKey(RunKey, true))
            if (k != null) k.DeleteValue(RunName, false);
        string lnk = AccesoPath();
        if (File.Exists(lnk)) File.Delete(lnk);
    }

    internal static bool InicioActivo()
    {
        using (RegistryKey k = Registry.CurrentUser.OpenSubKey(RunKey, false))
            return k != null && k.GetValue(RunName) != null;
    }

    internal static void PonInicio(string dir, bool on)
    {
        if (on) Instalar(dir);
        else
        {
            using (RegistryKey k = Registry.CurrentUser.OpenSubKey(RunKey, true))
                if (k != null) k.DeleteValue(RunName, false);
        }
    }

    static string AccesoPath()
    {
        return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.StartMenu), "Programs", "Tablero 3D.lnk");
    }

    static void CrearAcceso(string exe, string dir)
    {
        string lnk = AccesoPath();
        Directory.CreateDirectory(Path.GetDirectoryName(lnk));
        Type t = Type.GetTypeFromProgID("WScript.Shell");
        object sh = Activator.CreateInstance(t);
        object sc = t.InvokeMember("CreateShortcut", System.Reflection.BindingFlags.InvokeMethod, null, sh, new object[] { lnk });
        Type st = sc.GetType();
        st.InvokeMember("TargetPath", System.Reflection.BindingFlags.SetProperty, null, sc, new object[] { exe });
        st.InvokeMember("WorkingDirectory", System.Reflection.BindingFlags.SetProperty, null, sc, new object[] { dir });
        st.InvokeMember("WindowStyle", System.Reflection.BindingFlags.SetProperty, null, sc, new object[] { 7 });
        st.InvokeMember("Description", System.Reflection.BindingFlags.SetProperty, null, sc, new object[] { "Tablero 3D" });
        st.InvokeMember("IconLocation", System.Reflection.BindingFlags.SetProperty, null, sc, new object[] { exe + ",0" });
        st.InvokeMember("Save", System.Reflection.BindingFlags.InvokeMethod, null, sc, null);
    }
}

sealed class Bandeja : ApplicationContext
{
    readonly string dir, logPath, node;
    readonly EventWaitHandle aviso;
    readonly NotifyIcon icono;
    readonly System.Windows.Forms.Timer reloj;
    readonly List<long> caidas = new List<long>();
    Process servidor;
    IntPtr trabajo = IntPtr.Zero;
    bool propio, parando, reinicioPedido;
    int puerto = 8770, mudos;
    long ultimaSonda, arranco, graciaHasta;
    bool visto;
    string url = "http://127.0.0.1:8770/";
    string tasksDir = "";
    long estableDesde;
    MenuItem inicioItem;

    public Bandeja(string dir, bool silencioso, EventWaitHandle aviso)
    {
        this.dir = dir;
        this.aviso = aviso;
        this.logPath = Path.Combine(dir, "tablero-lanzador.log");
        this.node = BuscaNode();
        LeeAjustes();
        icono = new NotifyIcon();
        icono.Text = "Tablero 3D";
        icono.Visible = true;
        icono.Icon = CargaIcono();
        icono.DoubleClick += delegate { Abrir(); };
        ContextMenu menu = new ContextMenu();
        menu.MenuItems.Add("Abrir tablero", delegate { Abrir(); });
        menu.MenuItems.Add("Reiniciar", delegate { Reiniciar(); });
        inicioItem = new MenuItem("Iniciar con Windows", delegate { ToggleInicio(); });
        inicioItem.Checked = Program.InicioActivo();
        menu.MenuItems.Add(inicioItem);
        menu.MenuItems.Add("-");
        menu.MenuItems.Add("Salir", delegate { Salir(); });
        icono.ContextMenu = menu;
        reloj = new System.Windows.Forms.Timer();
        reloj.Interval = 400;
        reloj.Tick += delegate { Tic(); };
        reloj.Start();
        ArrancaOUne();
        if (!silencioso) AbrirCuandoListo();
        Log("arranque silencioso=" + silencioso + " puerto=" + puerto + " tareas=" + tasksDir);
    }

    void Tic()
    {
        if (aviso.WaitOne(0)) Abrir();
        if (servidor != null && servidor.HasExited && propio && !parando && !reinicioPedido)
            TrasCaida();
        if (propio && servidor != null && !servidor.HasExited && !parando && !reinicioPedido)
            MiraSiCuelga();
        if (reinicioPedido && (servidor == null || servidor.HasExited))
        {
            reinicioPedido = false;
            propio = false;
            ArrancaOUne();
        }
    }

    void ArrancaOUne()
    {
        LeeAjustes();
        string estado = Sonda();
        if (estado == "tablero")
        {
            propio = false;
            Log("unido al tablero que ya escuchaba en " + puerto);
            return;
        }
        if (estado == "ocupado")
        {
            Log("el puerto " + puerto + " esta ocupado y no es el tablero");
            Globo("El puerto " + puerto + " esta ocupado por otro programa.");
            return;
        }
        ArrancaServidor();
    }

    void ArrancaServidor()
    {
        if (node == null)
        {
            Log("no encuentro node.exe");
            Globo("No encuentro Node. Instalalo y vuelve a abrir el tablero.");
            return;
        }
        if (!File.Exists(Path.Combine(dir, "server.js")))
        {
            Log("no esta server.js en " + dir);
            Globo("No encuentro server.js junto al lanzador.");
            return;
        }
        ProcessStartInfo psi = new ProcessStartInfo();
        psi.FileName = node;
        psi.Arguments = File.Exists(Path.Combine(dir, "arranca.js")) ? "arranca.js" : "server.js";
        psi.WorkingDirectory = dir;
        psi.UseShellExecute = false;
        psi.CreateNoWindow = true;
        psi.RedirectStandardOutput = true;
        psi.RedirectStandardError = true;
        psi.StandardOutputEncoding = Encoding.UTF8;
        psi.StandardErrorEncoding = Encoding.UTF8;
        servidor = new Process();
        servidor.StartInfo = psi;
        servidor.EnableRaisingEvents = true;
        servidor.OutputDataReceived += delegate(object s, DataReceivedEventArgs e) { if (e.Data != null) Log(e.Data); };
        servidor.ErrorDataReceived += delegate(object s, DataReceivedEventArgs e) { if (e.Data != null) Log(e.Data); };
        try { servidor.Start(); }
        catch (Exception ex) { Log("no pude arrancar node: " + ex.Message); Globo("No pude arrancar el servidor."); return; }
        servidor.BeginOutputReadLine();
        servidor.BeginErrorReadLine();
        AsignaTrabajo(servidor);
        propio = true;
        estableDesde = Ahora();
        arranco = estableDesde;
        visto = false;
        mudos = 0;
        graciaHasta = 0;
        ultimaSonda = 0;
        Log("servidor pid=" + servidor.Id);
        EsperaListo();
    }

    void EsperaListo()
    {
        for (int i = 0; i < 50; i++)
        {
            if (Sonda() == "tablero") return;
            if (servidor != null && servidor.HasExited) return;
            Thread.Sleep(100);
        }
    }

    void AbrirCuandoListo()
    {
        EsperaListo();
        if (Sonda() == "tablero") Abrir();
    }

    void MiraSiCuelga()
    {
        long ahora = Ahora();
        // Un salto largo del reloj es el PC que acaba de despertar: no se cuenta como cuelgue.
        bool salto = ultimaSonda > 0 && ahora - ultimaSonda > 15000;
        if (!salto && ahora - ultimaSonda < 5000) return;
        ultimaSonda = ahora;
        if (salto) { mudos = 0; graciaHasta = ahora + 30000; }
        bool responde = SondaLenta() == "tablero";
        if (responde) { mudos = 0; visto = true; graciaHasta = 0; return; }
        if ((!visto && ahora - arranco < 90000) || ahora < graciaHasta) return;
        mudos++;
        if (mudos < 3) return;
        mudos = 0;
        Log("el servidor sigue abierto y no responde");
        MataServidor();
        TrasCaida();
    }

    string SondaLenta()
    {
        try
        {
            HttpWebRequest req = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:" + puerto + "/api/state");
            req.Timeout = 2500;
            req.ReadWriteTimeout = 2500;
            using (HttpWebResponse r = (HttpWebResponse)req.GetResponse())
            using (StreamReader rd = new StreamReader(r.GetResponseStream(), Encoding.UTF8))
            {
                string b = rd.ReadToEnd();
                if ((int)r.StatusCode == 200 && b.IndexOf("\"tasks\"", StringComparison.Ordinal) >= 0) return "tablero";
            }
        }
        catch { }
        return "mudo";
    }

    void TrasCaida()
    {
        int codigo = 0;
        try { codigo = servidor.ExitCode; } catch { }
        Log("el servidor salio con " + codigo);
        CierraTrabajo();
        servidor = null;
        propio = false;
        if (parando) return;
        long ahora = Ahora();
        if (estableDesde > 0 && ahora - estableDesde >= Program.EstableMs) caidas.Clear();
        for (int i = caidas.Count - 1; i >= 0; i--) if (ahora - caidas[i] >= Program.VentanaMs) caidas.RemoveAt(i);
        if (caidas.Count >= Program.Reintentos)
        {
            Log("deje de reintentar tras " + Program.Reintentos + " caidas");
            Globo("El servidor se ha caido varias veces. Mira tablero-lanzador.log.");
            return;
        }
        caidas.Add(ahora);
        int espera = EsperaMs(caidas.Count);
        Log("reintento " + caidas.Count + " en " + espera + " ms");
        Thread.Sleep(espera);
        if (!parando) ArrancaOUne();
        estableDesde = Ahora();
    }

    static int EsperaMs(int n)
    {
        int e = 1000;
        for (int i = 1; i < n; i++) { e *= 2; if (e >= 16000) return 16000; }
        return e;
    }

    void Reiniciar()
    {
        if (!propio)
        {
            Globo("Este tablero lo arranco otro proceso. Cierralo ahi para reiniciarlo.");
            return;
        }
        Log("reinicio pedido");
        reinicioPedido = true;
        MataServidor();
    }

    void Abrir()
    {
        try { Process.Start(url); }
        catch (Exception ex) { Log("no pude abrir el navegador: " + ex.Message); }
    }

    void ToggleInicio()
    {
        bool on = !Program.InicioActivo();
        Program.PonInicio(dir, on);
        inicioItem.Checked = Program.InicioActivo();
        Log(on ? "inicio con Windows activado" : "inicio con Windows quitado");
    }

    void Salir()
    {
        parando = true;
        reloj.Stop();
        if (propio) MataServidor();
        icono.Visible = false;
        icono.Dispose();
        ExitThread();
    }

    void MataArbol(int pid)
    {
        try
        {
            ProcessStartInfo k = new ProcessStartInfo();
            k.FileName = "taskkill";
            k.Arguments = "/PID " + pid + " /T /F";
            k.CreateNoWindow = true;
            k.UseShellExecute = false;
            Process p = Process.Start(k);
            if (p != null) p.WaitForExit(4000);
        }
        catch { }
    }

    void MataServidor()
    {
        int pid = 0;
        try { if (servidor != null) pid = servidor.Id; } catch { }
        CierraTrabajo();
        if (pid > 0) MataArbol(pid);
        if (servidor != null && !servidor.HasExited)
        {
            try { servidor.Kill(); } catch { }
            try { servidor.WaitForExit(3000); } catch { }
        }
        servidor = null;
        propio = false;
    }

    void LeeAjustes()
    {
        puerto = 8770;
        tasksDir = Path.Combine(dir, "tasks");
        try
        {
            string cfg = Path.Combine(dir, "config.json");
            string envCfg = Environment.GetEnvironmentVariable("TABLERO_CONFIG");
            if (!string.IsNullOrEmpty(envCfg)) cfg = Path.IsPathRooted(envCfg) ? envCfg : Path.Combine(dir, envCfg);
            if (File.Exists(cfg))
            {
                string json = File.ReadAllText(cfg, Encoding.UTF8);
                int p = LeeEntero(json, "port");
                if (p > 0) puerto = p;
                string t = LeeCadena(json, "tasksDir");
                if (!string.IsNullOrEmpty(t)) tasksDir = Path.IsPathRooted(t) ? t : Path.GetFullPath(Path.Combine(dir, t));
            }
            string envPort = Environment.GetEnvironmentVariable("TABLERO_PORT");
            int ep;
            if (!string.IsNullOrEmpty(envPort) && int.TryParse(envPort, out ep) && ep > 0) puerto = ep;
            string envTasks = Environment.GetEnvironmentVariable("TABLERO_TASKS_DIR");
            if (!string.IsNullOrEmpty(envTasks)) tasksDir = Path.IsPathRooted(envTasks) ? envTasks : Path.GetFullPath(Path.Combine(dir, envTasks));
        }
        catch (Exception ex) { Log("config: " + ex.Message); }
        url = "http://127.0.0.1:" + puerto + "/";
    }

    static int LeeEntero(string json, string clave)
    {
        string v = LeeValor(json, clave);
        int n;
        return v != null && int.TryParse(v.Trim().Trim('"'), out n) ? n : 0;
    }

    static string LeeCadena(string json, string clave)
    {
        string v = LeeValor(json, clave);
        if (v == null) return null;
        v = v.Trim();
        if (v.Length >= 2 && v[0] == '"')
        {
            int fin = 1;
            StringBuilder sb = new StringBuilder();
            while (fin < v.Length)
            {
                char c = v[fin++];
                if (c == '\\' && fin < v.Length) { sb.Append(v[fin++]); continue; }
                if (c == '"') break;
                sb.Append(c);
            }
            return sb.ToString();
        }
        return null;
    }

    static string LeeValor(string json, string clave)
    {
        string busca = "\"" + clave + "\"";
        int i = json.IndexOf(busca, StringComparison.Ordinal);
        if (i < 0) return null;
        i = json.IndexOf(':', i + busca.Length);
        if (i < 0) return null;
        return json.Substring(i + 1);
    }

    string Sonda()
    {
        try
        {
            HttpWebRequest req = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:" + puerto + "/api/state");
            req.Timeout = 800;
            req.ReadWriteTimeout = 800;
            using (HttpWebResponse r = (HttpWebResponse)req.GetResponse())
            using (Stream s = r.GetResponseStream())
            using (StreamReader rd = new StreamReader(s, Encoding.UTF8))
            {
                string b = rd.ReadToEnd();
                if ((int)r.StatusCode == 200 && b.IndexOf("\"tasks\"", StringComparison.Ordinal) >= 0) return "tablero";
            }
        }
        catch (WebException ex)
        {
            if (ex.Response == null && !PuertoOido()) return "libre";
            try
            {
                HttpWebRequest req = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:" + puerto + "/");
                req.Timeout = 800;
                using (HttpWebResponse r = (HttpWebResponse)req.GetResponse())
                using (StreamReader rd = new StreamReader(r.GetResponseStream(), Encoding.UTF8))
                    if (rd.ReadToEnd().IndexOf("Tablero 3D", StringComparison.Ordinal) >= 0) return "tablero";
            }
            catch { }
            if (PuertoOido()) return "ocupado";
            return "libre";
        }
        catch { }
        return PuertoOido() ? "ocupado" : "libre";
    }

    bool PuertoOido()
    {
        try
        {
            using (System.Net.Sockets.TcpClient c = new System.Net.Sockets.TcpClient())
            {
                IAsyncResult ar = c.BeginConnect("127.0.0.1", puerto, null, null);
                bool ok = ar.AsyncWaitHandle.WaitOne(400);
                if (!ok) return false;
                c.EndConnect(ar);
                return true;
            }
        }
        catch { return false; }
    }

    string BuscaNode()
    {
        string[] fijos = new string[] {
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "nodejs", "node.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "nodejs", "node.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "node", "node.exe")
        };
        for (int i = 0; i < fijos.Length; i++) if (File.Exists(fijos[i])) return fijos[i];
        string path = Environment.GetEnvironmentVariable("PATH") ?? "";
        string[] partes = path.Split(new char[] { ';' });
        for (int i = 0; i < partes.Length; i++)
        {
            try
            {
                string c = Path.Combine(partes[i].Trim().Trim('"'), "node.exe");
                if (File.Exists(c)) return c;
            }
            catch { }
        }
        return "node.exe";
    }

    Icon CargaIcono()
    {
        try { return Icon.ExtractAssociatedIcon(Application.ExecutablePath); }
        catch { }
        try
        {
            string png = Path.Combine(dir, "icono-192.png");
            if (File.Exists(png))
            {
                using (Bitmap src = new Bitmap(png))
                using (Bitmap b = new Bitmap(src, 16, 16))
                    return Icon.FromHandle(b.GetHicon());
            }
        }
        catch { }
        return SystemIcons.Application;
    }

    void Globo(string t)
    {
        try { icono.ShowBalloonTip(4000, "Tablero 3D", t, ToolTipIcon.Info); } catch { }
    }

    void Log(string linea)
    {
        try
        {
            string t = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " " + linea + Environment.NewLine;
            File.AppendAllText(logPath, t, Encoding.UTF8);
            FileInfo fi = new FileInfo(logPath);
            if (fi.Exists && fi.Length > 200000)
            {
                string s = File.ReadAllText(logPath, Encoding.UTF8);
                if (s.Length > 200000) File.WriteAllText(logPath, s.Substring(s.Length - 200000), Encoding.UTF8);
            }
        }
        catch { }
    }

    static long Ahora() { return DateTime.UtcNow.Ticks / TimeSpan.TicksPerMillisecond; }

    void AsignaTrabajo(Process p)
    {
        try
        {
            CierraTrabajo();
            trabajo = CreateJobObject(IntPtr.Zero, null);
            JOBOBJECT_EXTENDED_LIMIT_INFORMATION info = new JOBOBJECT_EXTENDED_LIMIT_INFORMATION();
            info.BasicLimitInformation.LimitFlags = 0x2000; // KILL_ON_JOB_CLOSE
            int len = Marshal.SizeOf(typeof(JOBOBJECT_EXTENDED_LIMIT_INFORMATION));
            IntPtr ptr = Marshal.AllocHGlobal(len);
            Marshal.StructureToPtr(info, ptr, false);
            SetInformationJobObject(trabajo, 9, ptr, (uint)len);
            Marshal.FreeHGlobal(ptr);
            AssignProcessToJobObject(trabajo, p.Handle);
        }
        catch (Exception ex) { Log("job: " + ex.Message); }
    }

    void CierraTrabajo()
    {
        if (trabajo != IntPtr.Zero)
        {
            CloseHandle(trabajo);
            trabajo = IntPtr.Zero;
        }
    }

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)]
    static extern IntPtr CreateJobObject(IntPtr a, string n);
    [DllImport("kernel32.dll")]
    static extern bool SetInformationJobObject(IntPtr h, int c, IntPtr i, uint l);
    [DllImport("kernel32.dll")]
    static extern bool AssignProcessToJobObject(IntPtr j, IntPtr p);
    [DllImport("kernel32.dll")]
    static extern bool CloseHandle(IntPtr h);

    [StructLayout(LayoutKind.Sequential)]
    struct JOBOBJECT_BASIC_LIMIT_INFORMATION
    {
        public long PerProcessUserTimeLimit;
        public long PerJobUserTimeLimit;
        public uint LimitFlags;
        public UIntPtr MinimumWorkingSetSize;
        public UIntPtr MaximumWorkingSetSize;
        public uint ActiveProcessLimit;
        public UIntPtr Affinity;
        public uint PriorityClass;
        public uint SchedulingClass;
    }

    [StructLayout(LayoutKind.Sequential)]
    struct IO_COUNTERS
    {
        public ulong ReadOperationCount, WriteOperationCount, OtherOperationCount;
        public ulong ReadTransferCount, WriteTransferCount, OtherTransferCount;
    }

    [StructLayout(LayoutKind.Sequential)]
    struct JOBOBJECT_EXTENDED_LIMIT_INFORMATION
    {
        public JOBOBJECT_BASIC_LIMIT_INFORMATION BasicLimitInformation;
        public IO_COUNTERS IoInfo;
        public UIntPtr ProcessMemoryLimit, JobMemoryLimit, PeakProcessMemoryUsed, PeakJobMemoryUsed;
    }
}
