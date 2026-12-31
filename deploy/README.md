# deploy

What the hosted demo needs. To run Aegis for yourself, use `compose.yaml` in the repository root.

The demo shows 24 made-up agents, and visitors can change nothing.

## The demo on your own machine

With the `.env` file from the main README, run this in the repository root:

```bash
docker compose -f compose.yaml -f deploy/compose.demo.yaml up -d --build
```

It has a database of its own, so your agents and the made-up ones never mix. It uses the same port as
your own Aegis, though, so stop that first with `docker compose stop`.

To remove the demo and everything in it, and to go back to your own Aegis:

```bash
docker compose -f compose.yaml -f deploy/compose.demo.yaml down -v
docker compose up -d
```

## The demo at AWS

```mermaid
flowchart LR
  visitor[Visitor] -- https, reading only --> cloudfront[CloudFront]
  cloudfront -- port 80 --> server
  github[GitHub workflow] -- image --> store[Image store]
  store --> server
  github -- "start this version" --> manager[Systems Manager]
  server -. asks for orders .-> manager
  subgraph server[One small server]
    app[Aegis] --- db[(PostgreSQL)]
    simulator[Simulator] -- events, with the key --> app
  end
```

- **Only CloudFront reaches the server.** It lets `GET` and `HEAD` through and nothing else. The server
  has no port for logging in.
- **No password is stored anywhere.** GitHub proves to AWS which repository and branch a workflow runs
  on, and gets a pass for one hour. The server makes the secrets for its database and its simulator
  itself, and they never leave it.
- **GitHub cannot raise its own rights.** The roles are made once by the owner of the account.

| File                                        | Job                                                             |
| ------------------------------------------- | --------------------------------------------------------------- |
| `aws/account.yaml`                          | Prepares the account, once: who may do what                     |
| `aws/*.tf`                                  | The server, its network and the website's address, in Terraform |
| `aws/demo.tftest.hcl`                       | Tests for the promises above. They need no account              |
| `aws/start-version.sh`                      | Tells the server which version to start                         |
| `server/`, `compose.server.yaml`            | What runs on the server                                         |
| `visit.sh`                                  | Checks a running demo from the outside                          |
| [`demo.yml`](../.github/workflows/demo.yml) | The workflow that uses all of this                              |

### Prepare the account

Everything happens in the browser, so nothing has to be installed.

1. Sign in to AWS and open **CloudShell**, the `>_` symbol at the top. It is a command line in the browser.
2. Choose **Actions**, **Upload file**, and pick `deploy/aws/account.yaml`.
3. Run this. It ends with a small table with two values:

   ```bash
   aws cloudformation deploy --stack-name aegis-demo-account --template-file account.yaml --capabilities CAPABILITY_NAMED_IAM
   aws cloudformation describe-stacks --stack-name aegis-demo-account --query "Stacks[0].Outputs" --output table
   ```

4. On GitHub, open the repository's **Settings**, **Secrets and variables**, **Actions**:
   - Under **Secrets**, add `AWS_DEPLOY_ROLE` with the value of `Role`.
   - Under **Variables**, add `AWS_REGION` with the value of `Region`.

For a repository other than this one, change `Repository` in `account.yaml` first. The two numbers are
the `id` of the owner and of the repository, from `https://api.github.com/repos/OWNER/NAME`.

### Put it up, update it, take it down

On GitHub, open **Actions**, **Demo**, **Run workflow**, and choose. The first start takes about 10 to 15
minutes, and the address is in the summary at the end. Afterwards, the same choice brings the newest
version of `main` to the server.

Taking it down removes everything that costs money. What remains is the preparation from above. To
remove that too, run this in CloudShell:

```bash
aws s3 rm "s3://aegis-demo-notes-$(aws sts get-caller-identity --query Account --output text)" --recursive
aws cloudformation delete-stack --stack-name aegis-demo-account
```

### What it costs

About 18 US dollars a month at list prices (December 2026, region us-east-1): the server 12.30, its
internet address 3.65, 20 GB of disk 1.60, and a few cents for the images. CloudFront is free up to
1 TB and 10 million requests a month. The server is set to slow down under constant load instead of
costing more.
