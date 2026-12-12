# Put Atlas World online on a Hostinger VPS

This runs one shared world that Atlas (iPad) and Daddy (laptop) both join with a secret world code.
The world is saved on the VPS in `data/world.json`.

## 1. Connect to the VPS
In Hostinger's hPanel, open your VPS and copy the SSH command, then on your laptop run something like:

    ssh root@YOUR_VPS_IP

## 2. Get the game onto the VPS
The repository is private, so make a read-only token on GitHub
(Settings > Developer settings > Fine-grained tokens, access to `Atlas-World`, Contents: Read-only), then:

    git clone https://YOUR_GITHUB_USER:YOUR_TOKEN@github.com/BlueGh05t/Atlas-World.git /opt/atlas-world
    cd /opt/atlas-world

(To update later: `cd /opt/atlas-world && git pull`, then restart with the command from your option below.)

## 3. Pick a world code
Make up a secret code and save it:

    echo "WORLD_CODE=pick-a-secret-code" > /opt/atlas-world/.env

## 4a. Run it with Docker (easiest if your VPS has the Docker template)

    docker compose up -d --build

Restart after an update: `docker compose up -d --build`.

## 4b. Or run it with Node directly

    curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
    apt-get install -y nodejs
    useradd --system --home /opt/atlas-world atlas
    npm install --omit=dev
    chown -R atlas /opt/atlas-world
    cp deploy/atlas-world.service /etc/systemd/system/
    systemctl enable --now atlas-world

Restart after an update: `systemctl restart atlas-world`. Logs: `journalctl -u atlas-world -f`.

## 5. Open the port
In hPanel's VPS firewall (and `ufw allow 8080` if you use ufw), allow TCP port 8080.

Now open `http://YOUR_VPS_IP:8080` on the laptop and on the iPad. Under **Play online together**,
pick who you are, type the world code, and press **Join our online world**.

## Optional: a nice address with HTTPS
If you have a domain, point it at the VPS IP, install Caddy (`apt install caddy`), put
`deploy/Caddyfile` (with your domain) at `/etc/caddy/Caddyfile`, open ports 80 and 443,
and run `systemctl reload caddy`. Then play at `https://your-domain`.

On the iPad you can tap Share > **Add to Home Screen** so it opens like an app.

## Backups
Copy `data/world.json` somewhere safe now and then. Deleting it starts a brand new world.
