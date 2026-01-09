# Kubernetes Deployment Guide

## Prerequisites

```bash
# Install kubectl
curl -LO "https://dl.k8s.io/release/$(curl -L -s https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl"
sudo install -o root -g root -m 0755 kubectl /usr/local/bin/kubectl

# Install minikube (for local testing)
curl -LO https://github.com/kubernetes/minikube/releases/latest/download/minikube-linux-amd64
sudo install minikube-linux-amd64 /usr/local/bin/minikube

# Or use existing cluster (EKS, GKE, AKS)
```

## Local Testing with Minikube

```bash
# Start Minikube cluster
minikube start --cpus=4 --memory=8192

# Build images in Minikube
eval $(minikube docker-env)
docker build -t three-tier-app:latest ./app
docker build -t three-tier-nginx:latest ./nginx

# Deploy
kubectl apply -f deployment/kubernetes.yml
kubectl apply -f deployment/kubernetes-secrets.yml

# Check status
kubectl get pods -n three-tier
kubectl get svc -n three-tier

# Access application
minikube service nginx -n three-tier

# View logs
kubectl logs -f deployment/app -n three-tier
```

## AWS EKS Deployment

```bash
# Create EKS cluster
eksctl create cluster \
  --name three-tier \
  --region us-east-1 \
  --nodegroup-name standard-nodes \
  --node-type t3.medium \
  --nodes 3 \
  --nodes-min 2 \
  --nodes-max 5

# Configure kubectl
aws eks update-kubeconfig --name three-tier --region us-east-1

# Verify connection
kubectl get nodes

# Deploy application
kubectl apply -f deployment/kubernetes.yml
kubectl apply -f deployment/kubernetes-secrets.yml

# Check deployment status
kubectl rollout status deployment/app -n three-tier
kubectl rollout status deployment/nginx -n three-tier

# Get load balancer URL
kubectl get svc nginx -n three-tier
# Copy EXTERNAL-IP and visit in browser
```

## GKE Deployment

```bash
# Create GKE cluster
gcloud container clusters create three-tier \
  --zone us-central1-a \
  --num-nodes 3 \
  --machine-type n1-standard-2

# Get credentials
gcloud container clusters get-credentials three-tier

# Deploy
kubectl apply -f deployment/kubernetes.yml

# Check status
kubectl get pods -n three-tier
kubectl get svc -n three-tier
```

## Common Kubectl Commands

```bash
# View all resources
kubectl get all -n three-tier

# View pods with IPs
kubectl get pods -o wide -n three-tier

# Describe pod (troubleshooting)
kubectl describe pod <pod-name> -n three-tier

# View logs
kubectl logs <pod-name> -n three-tier
kubectl logs -f <pod-name> -n three-tier  # tail

# Execute command in pod
kubectl exec -it <pod-name> -n three-tier -- /bin/sh

# Forward port for local access
kubectl port-forward <pod-name> 3000:3000 -n three-tier

# Scale deployment
kubectl scale deployment app --replicas=5 -n three-tier

# Update deployment
kubectl set image deployment/app app=three-tier-app:v2 -n three-tier

# Check HPA status
kubectl get hpa -n three-tier

# View events
kubectl get events -n three-tier
```

## Production Hardening

```bash
# 1. Use Private Container Registry
kubectl create secret docker-registry regcred \
  --docker-server=gcr.io \
  --docker-username=_json_key \
  --docker-password="$(cat key.json)" \
  -n three-tier

# 2. Enable RBAC
kubectl create serviceaccount app -n three-tier
kubectl create role app-reader \
  --verb=get --verb=list --resource=pods \
  -n three-tier

# 3. Configure Network Policies
# Already included in kubernetes.yml

# 4. Enable Pod Security Policy
# kubectl apply -f pod-security-policy.yml

# 5. Setup monitoring
helm install prometheus prometheus-community/kube-prometheus-stack \
  -n three-tier \
  --create-namespace

# 6. Setup logging
helm install fluentd fluent/fluentd -n three-tier

# 7. Setup ingress with TLS
# kubectl apply -f ingress.yml
```

## Scaling & Auto-scaling

```bash
# Manual scaling
kubectl scale deployment app --replicas=5 -n three-tier

# Check HPA
kubectl get hpa -n three-tier
kubectl describe hpa app-hpa -n three-tier

# Adjust HPA targets
kubectl patch hpa app-hpa -p '{"spec":{"minReplicas":3}}' -n three-tier
```

## Troubleshooting

```bash
# Check pod status
kubectl describe pod <pod-name> -n three-tier

# View pod logs
kubectl logs <pod-name> -n three-tier

# Check events
kubectl get events -n three-tier

# Debug with temporary pod
kubectl run -i -t debug --image=alpine --restart=Never -n three-tier

# Port forward for local testing
kubectl port-forward svc/app 3000:3000 -n three-tier
```
