# SplitBill Bot Deployment Guide

## Overview

This guide covers deploying the SplitBill Bot to various platforms and environments, from development to production.

## Prerequisites

- Node.js 18+ installed
- MongoDB 4.4+ (local or cloud)
- Meta Cloud API access
- Domain name (for production)
- SSL certificate (for production)

## Development Deployment

### Local Development

1. **Clone and Install**

```bash
git clone <repository-url>
cd SplitBill
npm install
```

2. **Environment Setup**

```bash
cp env.example .env
# Edit .env with your configuration
```

3. **Start MongoDB**

```bash
# Local MongoDB
mongod

# Or use MongoDB Atlas (cloud)
# Update MONGODB_URI in .env
```

4. **Run Application**

```bash
npm run dev
```

5. **Tunnel for Webhook (ngrok)**

```bash
# Install ngrok
npm install -g ngrok

# Start tunnel
ngrok http 3000

# Update META_WEBHOOK_URL in .env with ngrok URL
```

### Docker Development

1. **Create Dockerfile**

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .

EXPOSE 3000

CMD ["npm", "start"]
```

2. **Build and Run**

```bash
docker build -t splitbill-bot .
docker run -p 3000:3000 --env-file .env splitbill-bot
```

## Production Deployment

### Option 1: VPS/Cloud Server

#### 1. Server Setup (Ubuntu 20.04+)

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PM2
sudo npm install -g pm2

# Install MongoDB
wget -qO - https://www.mongodb.org/static/pgp/server-6.0.asc | sudo apt-key add -
echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu focal/mongodb-org/6.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-6.0.list
sudo apt-get update
sudo apt-get install -y mongodb-org

# Install Nginx
sudo apt install nginx -y

# Install Certbot for SSL
sudo apt install certbot python3-certbot-nginx -y
```

#### 2. Application Deployment

```bash
# Clone repository
git clone <repository-url>
cd SplitBill

# Install dependencies
npm ci --production

# Create systemd service
sudo nano /etc/systemd/system/splitbill-bot.service
```

**Service file content:**

```ini
[Unit]
Description=SplitBill Bot
After=network.target

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/home/ubuntu/SplitBill
ExecStart=/usr/bin/node src/index.js
Restart=always
RestartSec=10
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

```bash
# Enable and start service
sudo systemctl enable splitbill-bot
sudo systemctl start splitbill-bot
sudo systemctl status splitbill-bot
```

#### 3. Nginx Configuration

```bash
sudo nano /etc/nginx/sites-available/splitbill-bot
```

**Nginx configuration:**

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

```bash
# Enable site
sudo ln -s /etc/nginx/sites-available/splitbill-bot /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

#### 4. SSL Certificate

```bash
# Get SSL certificate
sudo certbot --nginx -d your-domain.com

# Auto-renewal
sudo crontab -e
# Add: 0 12 * * * /usr/bin/certbot renew --quiet
```

### Option 2: Docker Deployment

#### 1. Docker Compose

**docker-compose.yml:**

```yaml
version: "3.8"

services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - MONGODB_URI=mongodb://mongo:27017/splitbill
      - META_ACCESS_TOKEN=${META_ACCESS_TOKEN}
      - META_VERIFY_TOKEN=${META_VERIFY_TOKEN}
      - META_PHONE_NUMBER_ID=${META_PHONE_NUMBER_ID}
      - META_WEBHOOK_URL=${META_WEBHOOK_URL}
    depends_on:
      - mongo
    restart: unless-stopped

  mongo:
    image: mongo:6.0
    ports:
      - "27017:27017"
    volumes:
      - mongo_data:/data/db
    restart: unless-stopped

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - ./ssl:/etc/nginx/ssl
    depends_on:
      - app
    restart: unless-stopped

volumes:
  mongo_data:
```

#### 2. Deploy with Docker

```bash
# Create environment file
cp env.example .env
# Edit .env with production values

# Start services
docker-compose up -d

# Check logs
docker-compose logs -f app
```

### Option 3: Cloud Platforms

#### AWS Deployment

1. **EC2 Instance**

```bash
# Launch EC2 instance (t3.medium recommended)
# Install Docker
sudo yum update -y
sudo yum install -y docker
sudo service docker start
sudo usermod -a -G docker ec2-user

# Deploy application
git clone <repository-url>
cd SplitBill
docker-compose up -d
```

2. **Elastic Beanstalk**

```bash
# Install EB CLI
pip install awsebcli

# Initialize EB
eb init

# Create environment
eb create production

# Deploy
eb deploy
```

3. **ECS with Fargate**

```bash
# Create ECS cluster
aws ecs create-cluster --cluster-name splitbill-cluster

# Create task definition
aws ecs register-task-definition --cli-input-json file://task-definition.json

# Create service
aws ecs create-service --cluster splitbill-cluster --service-name splitbill-service --task-definition splitbill-task
```

#### Google Cloud Platform

1. **App Engine**

```bash
# Install gcloud CLI
curl https://sdk.cloud.google.com | bash

# Initialize project
gcloud init

# Deploy to App Engine
gcloud app deploy
```

2. **Cloud Run**

```bash
# Build and push image
docker build -t gcr.io/PROJECT_ID/splitbill-bot .
docker push gcr.io/PROJECT_ID/splitbill-bot

# Deploy to Cloud Run
gcloud run deploy splitbill-bot --image gcr.io/PROJECT_ID/splitbill-bot --platform managed
```

#### Heroku Deployment

1. **Heroku CLI Setup**

```bash
# Install Heroku CLI
npm install -g heroku

# Login to Heroku
heroku login

# Create app
heroku create splitbill-bot

# Set environment variables
heroku config:set NODE_ENV=production
heroku config:set MONGODB_URI=your_mongodb_uri
heroku config:set META_ACCESS_TOKEN=your_token
heroku config:set META_VERIFY_TOKEN=your_verify_token
heroku config:set META_PHONE_NUMBER_ID=your_phone_id
heroku config:set META_WEBHOOK_URL=https://splitbill-bot.herokuapp.com/webhook

# Deploy
git push heroku main
```

## Database Setup

### MongoDB Atlas (Recommended)

1. **Create Cluster**

   - Go to [MongoDB Atlas](https://cloud.mongodb.com/)
   - Create new cluster
   - Choose region closest to your deployment
   - Select M0 (free tier) or higher

2. **Configure Access**

   - Add IP addresses to whitelist
   - Create database user
   - Get connection string

3. **Update Environment**

```env
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/splitbill?retryWrites=true&w=majority
```

### Local MongoDB

```bash
# Install MongoDB
sudo apt install mongodb-org

# Start service
sudo systemctl start mongod
sudo systemctl enable mongod

# Create database
mongo
use splitbill
```

## Monitoring and Logging

### Application Monitoring

1. **PM2 Monitoring**

```bash
# Install PM2
npm install -g pm2

# Start with monitoring
pm2 start src/index.js --name splitbill-bot

# Monitor
pm2 monit
pm2 logs splitbill-bot
```

2. **Health Checks**

```bash
# Add to crontab
*/5 * * * * curl -f http://localhost:3000/health || pm2 restart splitbill-bot
```

### Log Management

1. **Log Rotation**

```bash
# Install logrotate
sudo apt install logrotate

# Configure log rotation
sudo nano /etc/logrotate.d/splitbill-bot
```

**Logrotate configuration:**

```
/var/log/splitbill-bot/*.log {
    daily
    missingok
    rotate 7
    compress
    delaycompress
    notifempty
    create 644 ubuntu ubuntu
    postrotate
        systemctl reload splitbill-bot
    endscript
}
```

2. **Centralized Logging**

```bash
# Install ELK Stack (Elasticsearch, Logstash, Kibana)
# Or use cloud services like AWS CloudWatch, Google Cloud Logging
```

## Security Configuration

### Firewall Setup

```bash
# Configure UFW
sudo ufw enable
sudo ufw allow ssh
sudo ufw allow 80
sudo ufw allow 443
sudo ufw deny 3000  # Block direct access to app port
```

### SSL/TLS Configuration

1. **Let's Encrypt**

```bash
# Install certbot
sudo apt install certbot python3-certbot-nginx

# Get certificate
sudo certbot --nginx -d your-domain.com

# Auto-renewal
sudo crontab -e
# Add: 0 12 * * * /usr/bin/certbot renew --quiet
```

2. **Custom SSL**

```bash
# Place certificates in /etc/nginx/ssl/
sudo mkdir -p /etc/nginx/ssl
sudo cp your-cert.pem /etc/nginx/ssl/
sudo cp your-key.pem /etc/nginx/ssl/
```

### Environment Security

```bash
# Secure environment file
sudo chmod 600 /home/ubuntu/SplitBill/.env
sudo chown ubuntu:ubuntu /home/ubuntu/SplitBill/.env
```

## Backup and Recovery

### Database Backup

```bash
# MongoDB backup
mongodump --uri="mongodb://localhost:27017/splitbill" --out=/backup/$(date +%Y%m%d)

# Automated backup script
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
mongodump --uri="mongodb://localhost:27017/splitbill" --out=/backup/$DATE
tar -czf /backup/splitbill_$DATE.tar.gz /backup/$DATE
rm -rf /backup/$DATE
```

### Application Backup

```bash
# Backup application
tar -czf /backup/splitbill-app-$(date +%Y%m%d).tar.gz /home/ubuntu/SplitBill

# Backup configuration
cp /etc/nginx/sites-available/splitbill-bot /backup/
cp /etc/systemd/system/splitbill-bot.service /backup/
```

## Scaling and Performance

### Horizontal Scaling

1. **Load Balancer**

```nginx
upstream splitbill_backend {
    server 127.0.0.1:3000;
    server 127.0.0.1:3001;
    server 127.0.0.1:3002;
}

server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://splitbill_backend;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

2. **Multiple Instances**

```bash
# Start multiple PM2 instances
pm2 start src/index.js -i 4 --name splitbill-bot
```

### Database Optimization

1. **MongoDB Indexing**

```javascript
// Create indexes for better performance
db.transactions.createIndex({ debtorId: 1, isSettled: 1 });
db.transactions.createIndex({ creditorId: 1, isSettled: 1 });
db.transactions.createIndex({ groupId: 1, isSettled: 1 });
db.transactions.createIndex({ createdAt: -1 });
```

2. **Connection Pooling**

```javascript
// In database configuration
mongoose.connect(uri, {
  maxPoolSize: 10,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
});
```

## Troubleshooting

### Common Issues

1. **Application Won't Start**

```bash
# Check logs
pm2 logs splitbill-bot
journalctl -u splitbill-bot

# Check environment
cat .env
```

2. **Database Connection Issues**

```bash
# Test MongoDB connection
mongo mongodb://localhost:27017/splitbill

# Check MongoDB status
sudo systemctl status mongod
```

3. **Webhook Not Working**

```bash
# Test webhook endpoint
curl -X GET "https://your-domain.com/webhook?hub.verify_token=your_token&hub.challenge=test"

# Check webhook logs
tail -f /var/log/nginx/access.log
```

### Performance Issues

1. **High Memory Usage**

```bash
# Monitor memory
free -h
pm2 monit

# Restart if needed
pm2 restart splitbill-bot
```

2. **Slow Database Queries**

```bash
# Enable MongoDB profiling
db.setProfilingLevel(2)
db.system.profile.find().sort({ts: -1}).limit(5)
```

## Maintenance

### Regular Maintenance

1. **System Updates**

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Update Node.js
sudo npm install -g n
sudo n stable
```

2. **Application Updates**

```bash
# Pull latest changes
git pull origin main
npm ci --production
pm2 restart splitbill-bot
```

3. **Database Maintenance**

```bash
# Compact database
mongo splitbill --eval "db.runCommand({compact: 'transactions'})"

# Check database size
mongo splitbill --eval "db.stats()"
```

### Monitoring Scripts

```bash
#!/bin/bash
# Health check script
if ! curl -f http://localhost:3000/health > /dev/null 2>&1; then
    echo "Application is down, restarting..."
    pm2 restart splitbill-bot
    # Send notification
    curl -X POST "https://hooks.slack.com/services/YOUR/SLACK/WEBHOOK" \
         -H "Content-Type: application/json" \
         -d '{"text":"SplitBill Bot restarted due to health check failure"}'
fi
```

## Disaster Recovery

### Backup Strategy

1. **Daily Backups**

```bash
# Database backup
0 2 * * * /home/ubuntu/backup-db.sh

# Application backup
0 3 * * * /home/ubuntu/backup-app.sh
```

2. **Recovery Procedures**

```bash
# Restore database
mongorestore --uri="mongodb://localhost:27017/splitbill" /backup/20240101

# Restore application
tar -xzf /backup/splitbill-app-20240101.tar.gz -C /home/ubuntu/
```

This comprehensive deployment guide covers all aspects of deploying the SplitBill Bot from development to production, including security, monitoring, and maintenance considerations.
